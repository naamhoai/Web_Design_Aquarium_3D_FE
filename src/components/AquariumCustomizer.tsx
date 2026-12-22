import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle, ArrowLeft, Box, CheckCircle2, ChevronUp, Copy, Eye, EyeOff, Fish as FishIcon, LayoutTemplate, Leaf,
  Loader2, Minus, Plus, Redo2, RotateCcw, RotateCw, Ruler, Share2, ShoppingCart, Sun, Trash2, Undo2, X,
} from 'lucide-react';
import { api } from '../services/api';
import type { CompatibilityResult, UserDesignResponse } from '../services/api';
import type { AddToCartInput } from '../cart';
import { toast } from './Toast';
import { StudioScene, type ViewId } from '../studio/StudioScene';
import { loadThumbnails } from '../studio/thumbnails';
import { useDesign } from '../studio/useDesign';
import {
  BACKDROPS, DECOR, FALLBACK_PRICES, FISH, MAX_DECOR, MAX_FISH, MOODS, STANDS, TANKS, TEMPLATES,
  changeShape, clampDecor, clampScale, designLines, deserialize, fishTotal, fromTemplate, keysOf, newId, placeNew, serialize, toCartLines,
  type DecorItem, type DecorKind, type Design, type FishKind, type P2, type TemplateId,
} from '../studio/design';
import '../studio/studio.css';

const DRAFT_KEY = 'aquarium_studio_draft';
const vnd = (n: number) => `${n.toLocaleString('vi-VN')}₫`;

type Step = 'template' | 'tank' | 'decor' | 'fish' | 'mood';
const STEPS: { id: Step; label: string; icon: React.ReactNode; title: string; hint: string }[] = [
  { id: 'template', label: 'Mẫu', icon: <LayoutTemplate size={20} />, title: 'Bắt đầu từ một mẫu', hint: 'Chọn mẫu gần với ý bạn nhất rồi sửa thoải mái.' },
  { id: 'tank', label: 'Bể', icon: <Box size={20} />, title: 'Bể, kệ và phông nền', hint: 'Đổi bể lúc nào cũng được, bố cục bên trong được giữ lại.' },
  { id: 'decor', label: 'Bố cục', icon: <Leaf size={20} />, title: 'Đá, lũa và cây', hint: 'Kéo một món vào bể, hoặc bấm để thả vào chỗ còn trống.' },
  { id: 'fish', label: 'Cá', icon: <FishIcon size={20} />, title: 'Thả cá', hint: 'Thêm cá để xem chúng bơi và có sống hợp với bể này không.' },
  { id: 'mood', label: 'Ánh sáng', icon: <Sun size={20} />, title: 'Xem trong phòng', hint: 'Chỉ để ngắm thử, không tính vào giá.' },
];
const VIEWS: { id: ViewId; label: string }[] = [
  { id: 'front', label: 'Trước' }, { id: 'side', label: 'Nghiêng' }, { id: 'top', label: 'Trên' }, { id: 'close', label: 'Cận' }, { id: 'room', label: 'Cả phòng' },
];

interface AquariumCustomizerProps {
  onAddToCart: (item: AddToCartInput) => void;
  onBackToStore?: () => void;
  initialDesign?: UserDesignResponse | null;
  /** Mở hộp thoại đăng nhập (lưu bản vẽ cần tài khoản). */
  onRequireLogin?: () => void;
}

function loadShared(d: UserDesignResponse): Design | null {
  try {
    return deserialize(d.name, d.tankDimensions, d.sceneData);
  } catch {
    return null;
  }
}

function loadDraft(): Design | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const o = JSON.parse(raw) as { name?: unknown; tankDimensions?: unknown; sceneData?: unknown };
    return deserialize(typeof o.name === 'string' ? o.name : TEMPLATES.empty.design.name, o.tankDimensions, o.sceneData);
  } catch {
    return null;
  }
}

export const AquariumCustomizer: React.FC<AquariumCustomizerProps> = ({ onAddToCart, onBackToStore, initialDesign, onRequireLogin }) => {
  const { design, change, checkpoint, live, undo, redo, canUndo, canRedo } = useDesign(
    () => (initialDesign && loadShared(initialDesign)) || loadDraft() || fromTemplate('amazon'),
  );
  const [step, setStep] = useState<Step>('template');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [incoming, setIncoming] = useState<DecorKind | null>(null);
  const [view, setView] = useState<{ id: ViewId; nonce: number }>({ id: 'side', nonce: 0 });
  const [rulers, setRulers] = useState(false);
  const [viewing, setViewing] = useState(false);
  const [showBill, setShowBill] = useState(false);
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const [prices, setPrices] = useState<Record<string, number>>({});
  const [bio, setBio] = useState<{ state: 'idle' | 'checking' | 'done' | 'offline'; result: CompatibilityResult | null }>({ state: 'idle', result: null });
  const [saving, setSaving] = useState(false);
  const [shareUrl, setShareUrl] = useState<string | null>(null);

  const reducedMotion = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, []);
  const selected = design.decor.find((it) => it.id === selectedId) ?? null;
  const lines = designLines(design);
  const priceOf = (sku: string) => prices[sku] ?? FALLBACK_PRICES[sku] ?? 0;
  const total = lines.reduce((sum, l) => sum + priceOf(l.sku) * l.quantity, 0);
  const swimming = fishTotal(design);

  // Link chia sẻ tải xong sau khi Studio đã mở
  const openedShare = useRef(initialDesign?.id ?? null);
  useEffect(() => {
    if (!initialDesign || openedShare.current === initialDesign.id) return;
    openedShare.current = initialDesign.id;
    const shared = loadShared(initialDesign);
    if (shared) change(() => shared);
    else toast({ kind: 'danger', message: 'Không mở được bản thiết kế này.' });
  }, [initialDesign, change]);

  // Tự lưu nháp trên máy để tải lại trang không mất công
  useEffect(() => {
    const t = window.setTimeout(() => {
      try {
        localStorage.setItem(DRAFT_KEY, JSON.stringify({ name: design.name, ...serialize(design) }));
      } catch { /* trình duyệt chặn lưu trữ: bỏ qua */ }
    }, 500);
    return () => window.clearTimeout(t);
  }, [design]);

  useEffect(() => {
    let mounted = true;
    const t = window.setTimeout(() => {
      loadThumbnails().then((r) => { if (mounted) setThumbs(r); });
    }, 300);
    (async () => {
      const studio = (await api.getCategories())?.find((c) => c.slug === 'linh-kien-studio-3d');
      const products = studio && (await api.getProducts({ categoryId: studio.id, size: 50 }));
      if (!mounted || !products) return;
      setPrices(Object.fromEntries(products.map((p) => [p.defaultVariantSku ?? p.sku, Number(p.price ?? p.basePrice)])));
    })();
    return () => {
      mounted = false;
      window.clearTimeout(t);
    };
  }, []);

  // Hỏi server xem các loài có hợp nhau và hợp bể không
  const { fish, shape } = design;
  useEffect(() => {
    const present = keysOf(FISH).filter((k) => fish[k] > 0);
    if (present.length === 0) {
      setBio({ state: 'idle', result: null });
      return;
    }
    let cancelled = false;
    setBio((b) => ({ ...b, state: 'checking' }));
    const t = window.setTimeout(async () => {
      const result = await api.checkCompatibility(
        present.map((k) => FISH[k].speciesId), TANKS[shape].liters,
        Object.fromEntries(present.map((k) => [FISH[k].speciesId, fish[k]])),
      );
      if (!cancelled) setBio({ state: result ? 'done' : 'offline', result });
    }, 400);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [fish, shape]);

  // ------------------------------------------------------------ Thao tác với đồ trang trí

  const editItem = useCallback((item: DecorItem) => {
    live((d) => ({ ...d, decor: d.decor.map((it) => (it.id === item.id ? item : it)) }));
  }, [live]);

  const addDecor = (kind: DecorKind, at?: P2) => {
    if (design.decor.length >= MAX_DECOR) {
      toast({ kind: 'warning', message: `Bể chứa tối đa ${MAX_DECOR} món trang trí. Bỏ bớt một món để thêm món mới.` });
      return;
    }
    const item = placeNew(design, kind, at);
    change((d) => ({ ...d, decor: [...d.decor, item] }));
    setSelectedId(item.id);
  };

  const dropRef = useRef(addDecor);
  useEffect(() => { dropRef.current = addDecor; });
  const handleDrop = useCallback((kind: DecorKind, at: P2 | null) => {
    setIncoming(null);
    if (at) dropRef.current(kind, at);
  }, []);

  const patchSelected = useCallback((patch: (it: DecorItem) => DecorItem) => {
    change((d) => ({ ...d, decor: d.decor.map((it) => (it.id === selectedId ? clampDecor(d.shape, patch(it)) : it)) }));
  }, [change, selectedId]);

  const removeSelected = useCallback(() => {
    change((d) => ({ ...d, decor: d.decor.filter((it) => it.id !== selectedId) }));
    setSelectedId(null);
  }, [change, selectedId]);

  const duplicateSelected = () => {
    if (!selected) return;
    if (design.decor.length >= MAX_DECOR) {
      toast({ kind: 'warning', message: `Bể chứa tối đa ${MAX_DECOR} món trang trí.` });
      return;
    }
    const copy = clampDecor(design.shape, { ...selected, id: newId(), x: selected.x + 0.28, z: selected.z + 0.1, r: selected.r + 0.8, seed: selected.seed + 1 });
    change((d) => ({ ...d, decor: [...d.decor, copy] }));
    setSelectedId(copy.id);
  };

  const setFish = (kind: FishKind, n: number) => {
    const others = swimming - design.fish[kind];
    const next = Math.max(0, Math.min(n, MAX_FISH - others));
    if (n > next) toast({ kind: 'warning', message: `Studio hiển thị tối đa ${MAX_FISH} con cá.` });
    change((d) => ({ ...d, fish: { ...d.fish, [kind]: next } }));
  };

  // Phím tắt
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || shareUrl) return;
      const key = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && (key === 'z' || key === 'y')) {
        e.preventDefault();
        if (key === 'y' || e.shiftKey) redo();
        else undo();
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Escape') {
        setSelectedId(null);
        setViewing(false);
        setShowBill(false);
        return;
      }
      if (!selectedId) return;
      const nudge = 0.06;
      const moves: Record<string, (it: DecorItem) => DecorItem> = {
        arrowleft: (it) => ({ ...it, x: it.x - nudge }),
        arrowright: (it) => ({ ...it, x: it.x + nudge }),
        arrowup: (it) => ({ ...it, z: it.z - nudge }),
        arrowdown: (it) => ({ ...it, z: it.z + nudge }),
        r: (it) => ({ ...it, r: it.r + Math.PI / 12 }),
        '+': (it) => ({ ...it, s: clampScale(it.s * 1.1) }),
        '=': (it) => ({ ...it, s: clampScale(it.s * 1.1) }),
        '-': (it) => ({ ...it, s: clampScale(it.s / 1.1) }),
      };
      if (moves[key]) {
        e.preventDefault();
        patchSelected(moves[key]);
      } else if (key === 'delete' || key === 'backspace') {
        e.preventDefault();
        removeSelected();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [patchSelected, redo, removeSelected, selectedId, shareUrl, undo]);

  // ------------------------------------------------------------ Lưu & mua

  const displayName = design.name.trim() || TEMPLATES.empty.design.name;

  const handleAddToCart = () => {
    onAddToCart({
      id: `custom-tank-${Date.now()}`,
      name: displayName,
      price: total,
      isCustom: true,
      description: lines.map((l) => (l.quantity > 1 ? `${l.label} ×${l.quantity}` : l.label)).join(' · '),
      lines: toCartLines(design),
    });
    toast({ kind: 'success', message: 'Đã thêm bể của bạn vào giỏ hàng.' });
  };

  const handleSave = async () => {
    if (!api.getCurrentUser()) {
      toast({ kind: 'info', message: 'Đăng nhập để lưu và lấy link chia sẻ. Bản thiết kế vẫn được giữ trên máy này.' });
      onRequireLogin?.();
      return;
    }
    setSaving(true);
    try {
      const res = await api.save3DDesign({ name: displayName, ...serialize(design), components: toCartLines(design) });
      if (res.success && res.data) setShareUrl(`${window.location.origin}/?design=${res.data.shareSlug}`);
      else {
        toast({ kind: 'danger', message: res.message || 'Chưa lưu được bản thiết kế. Vui lòng thử lại.' });
        if (res.status === 401) onRequireLogin?.();
      }
    } finally {
      setSaving(false);
    }
  };

  const copyShare = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast({ kind: 'success', message: 'Đã sao chép link.' });
    } catch {
      toast({ kind: 'warning', message: 'Trình duyệt chặn sao chép. Hãy chọn link và sao chép thủ công.' });
    }
  };

  const applyTemplate = (id: TemplateId) => {
    change(() => fromTemplate(id));
    setSelectedId(null);
    setView((v) => ({ id: v.id, nonce: v.nonce + 1 }));
    if (id === 'empty') setStep('tank');
  };

  const current = STEPS.find((s) => s.id === step)!;
  const next = STEPS[STEPS.indexOf(current) + 1];
  const tank = TANKS[design.shape];

  return (
    <section id="customizer" className={`st ${viewing ? 'is-viewing' : ''} ${incoming ? 'is-dragging' : ''}`} aria-label="Studio thiết kế bể cá 3D">
      <nav className="st-rail" aria-label="Các bước thiết kế">
        {onBackToStore && (
          <button type="button" className="st-rail-back" onClick={onBackToStore}><ArrowLeft size={18} /><span>Cửa hàng</span></button>
        )}
        {STEPS.map((s) => (
          <button key={s.id} type="button" className="st-rail-btn" aria-current={step === s.id ? 'step' : undefined} onClick={() => setStep(s.id)}>
            {s.icon}<span>{s.label}</span>
            {s.id === 'decor' && design.decor.length > 0 && <em>{design.decor.length}</em>}
            {s.id === 'fish' && swimming > 0 && <em>{swimming}</em>}
          </button>
        ))}
      </nav>

      <aside className="st-panel" aria-labelledby="st-panel-title">
        <header>
          <h2 id="st-panel-title">{current.title}</h2>
          <p>{current.hint}</p>
        </header>
        <div className="st-panel-body" key={step}>
          {step === 'template' && (
            <div className="st-stack">
              {keysOf(TEMPLATES).map((id) => (
                <button key={id} type="button" className="st-template" onClick={() => applyTemplate(id)}>
                  <Thumb src={thumbs[`t-${id}`]} />
                  <span><b>{TEMPLATES[id].label}</b><small>{TEMPLATES[id].note}</small></span>
                </button>
              ))}
              <p className="st-note">Chọn mẫu sẽ thay bố cục đang có. Bấm hoàn tác nếu đổi ý.</p>
            </div>
          )}

          {step === 'tank' && (
            <>
              <h3>Dáng bể</h3>
              <div className="st-stack" role="radiogroup" aria-label="Dáng bể">
                {keysOf(TANKS).map((id) => (
                  <Choice key={id} on={design.shape === id} onClick={() => { if (id !== design.shape) change((d) => changeShape(d, id)); }}
                    media={<Thumb src={thumbs[`s-${id}`]} />} title={TANKS[id].label}
                    note={`${TANKS[id].cm.join(' × ')} cm · ${TANKS[id].liters} lít`} price={vnd(priceOf(TANKS[id].sku))} />
                ))}
              </div>
              <h3>Kệ</h3>
              <div className="st-stack" role="radiogroup" aria-label="Kệ">
                {keysOf(STANDS).map((id) => (
                  <Choice key={id} on={design.stand === id}
                    onClick={() => { change((d) => ({ ...d, stand: id })); if (id !== 'none') setView((v) => ({ id: 'room', nonce: v.nonce + 1 })); }}
                    title={STANDS[id].label} note={STANDS[id].note} price={STANDS[id].sku ? vnd(priceOf(STANDS[id].sku)) : ''} />
                ))}
              </div>
              <h3>Phông nền</h3>
              <div className="st-stack" role="radiogroup" aria-label="Phông nền">
                {keysOf(BACKDROPS).map((id) => (
                  <Choice key={id} on={design.backdrop === id} onClick={() => change((d) => ({ ...d, backdrop: id }))}
                    media={<i className={`st-swatch st-bg-${id}`} />} title={BACKDROPS[id].label} note={BACKDROPS[id].note} price={vnd(priceOf(BACKDROPS[id].sku))} />
                ))}
              </div>
            </>
          )}

          {step === 'decor' && (
            <>
              <div className="st-stack">
                {keysOf(DECOR).map((kind) => (
                  <DecorCard key={kind} kind={kind} thumb={thumbs[kind]} price={vnd(priceOf(DECOR[kind].sku))}
                    onAdd={() => addDecor(kind)} onDragStart={() => { setSelectedId(null); setIncoming(kind); }} />
                ))}
              </div>
              <h3>Đang có trong bể <span>{design.decor.length}/{MAX_DECOR}</span></h3>
              {design.decor.length === 0 ? (
                <p className="st-note">Chưa có gì. Hãy thử một khúc lũa lớn lệch sang một bên, rồi thêm đá và cây quanh gốc.</p>
              ) : (
                <div className="st-chips">
                  {design.decor.map((it, i) => (
                    <button key={it.id} type="button" aria-pressed={it.id === selectedId} onClick={() => setSelectedId(it.id === selectedId ? null : it.id)}>
                      {DECOR[it.kind].label} {design.decor.slice(0, i + 1).filter((o) => o.kind === it.kind).length}
                    </button>
                  ))}
                </div>
              )}
            </>
          )}

          {step === 'fish' && (
            <>
              <BioReport bio={bio} hasFish={swimming > 0} />
              <div className="st-stack">
                {keysOf(FISH).map((kind) => {
                  const f = FISH[kind];
                  const n = design.fish[kind];
                  return (
                    <div key={kind} className={`st-fish ${n ? 'is-on' : ''}`}>
                      <Thumb src={thumbs[kind]} />
                      <div>
                        <b>{f.label}</b>
                        <small>Nước {f.water} · bể từ {f.minLiters} lít{f.school > 1 ? ` · đàn ${f.school}+` : ''}</small>
                        <span className="st-price">{vnd(priceOf(f.sku))}/con</span>
                      </div>
                      {n === 0 ? (
                        <button type="button" className="st-btn" onClick={() => setFish(kind, f.school)}>Thả {f.school} con</button>
                      ) : (
                        <div className="st-stepper">
                          <button type="button" aria-label={`Bớt một ${f.label}`} onClick={() => setFish(kind, n - 1)}><Minus size={16} /></button>
                          <output aria-label={`Số ${f.label}`}>{n}</output>
                          <button type="button" aria-label={`Thêm một ${f.label}`} onClick={() => setFish(kind, n + 1)}><Plus size={16} /></button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {step === 'mood' && (
            <>
              <div className="st-stack" role="radiogroup" aria-label="Ánh sáng phòng">
                {keysOf(MOODS).map((id) => (
                  <Choice key={id} on={design.mood === id} onClick={() => change((d) => ({ ...d, mood: id }))}
                    media={<i className="st-swatch" style={{ background: MOODS[id].swatch }} />} title={MOODS[id].label} note={MOODS[id].note} />
                ))}
              </div>
              <h3><label htmlFor="st-lamp">Độ sáng đèn bể</label> <span>{Math.round(design.intensity * 100)}%</span></h3>
              <input id="st-lamp" type="range" min={0.5} max={2} step={0.05} value={design.intensity}
                onPointerDown={checkpoint} onKeyDown={(e) => { if (e.key.startsWith('Arrow') && !e.repeat) checkpoint(); }}
                onChange={(e) => { const v = Number(e.target.value); live((d) => ({ ...d, intensity: v })); }} />
            </>
          )}
        </div>
        {next && <button type="button" className="st-next" onClick={() => setStep(next.id)}>Tiếp: {next.title}</button>}
      </aside>

      <div className="st-stage">
        <p className="st-loading">Đang dựng bể 3D</p>
        <StudioScene design={design} selectedId={selectedId} onSelect={setSelectedId} onEditStart={checkpoint} onEdit={editItem}
          incoming={incoming} onDrop={handleDrop} view={view} rulers={rulers} reducedMotion={reducedMotion} />

        <div className="st-top">
          <div className="st-group st-edit">
            <input className="st-name" value={design.name} maxLength={80} aria-label="Tên bể của bạn" spellCheck={false}
              onFocus={checkpoint} onChange={(e) => { const name = e.target.value; live((d) => ({ ...d, name })); }} />
            <button type="button" onClick={undo} disabled={!canUndo} aria-label="Hoàn tác" title="Hoàn tác (Ctrl+Z)"><Undo2 size={18} /></button>
            <button type="button" onClick={redo} disabled={!canRedo} aria-label="Làm lại" title="Làm lại (Ctrl+Y)"><Redo2 size={18} /></button>
          </div>
          <div className="st-group">
            <button type="button" aria-pressed={rulers} onClick={() => setRulers((v) => !v)} aria-label="Hiện kích thước" title="Hiện kích thước"><Ruler size={18} /></button>
            <button type="button" aria-pressed={viewing} onClick={() => { setViewing((v) => !v); setSelectedId(null); }}
              aria-label={viewing ? 'Hiện bảng công cụ' : 'Ẩn bảng công cụ để ngắm bể'} title={viewing ? 'Hiện bảng công cụ' : 'Ẩn bảng công cụ để ngắm bể'}>
              {viewing ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </div>

        <div className="st-low">
          {selected ? (
            <div className="st-group st-tools" role="toolbar" aria-label={`Chỉnh ${DECOR[selected.kind].label}`}>
              <strong>{DECOR[selected.kind].label}</strong>
              <button type="button" onClick={() => patchSelected((it) => ({ ...it, r: it.r - Math.PI / 12 }))} aria-label="Xoay trái" title="Xoay trái"><RotateCcw size={18} /></button>
              <button type="button" onClick={() => patchSelected((it) => ({ ...it, r: it.r + Math.PI / 12 }))} aria-label="Xoay phải" title="Xoay phải (R)"><RotateCw size={18} /></button>
              <button type="button" onClick={() => patchSelected((it) => ({ ...it, s: clampScale(it.s / 1.1) }))} aria-label="Thu nhỏ" title="Thu nhỏ (−)"><Minus size={18} /></button>
              <button type="button" onClick={() => patchSelected((it) => ({ ...it, s: clampScale(it.s * 1.1) }))} aria-label="Phóng to" title="Phóng to (+)"><Plus size={18} /></button>
              <button type="button" onClick={duplicateSelected} aria-label="Nhân đôi" title="Nhân đôi"><Copy size={18} /></button>
              <button type="button" className="is-danger" onClick={removeSelected} aria-label="Bỏ khỏi bể" title="Bỏ khỏi bể (Delete)"><Trash2 size={18} /></button>
            </div>
          ) : (
            <div className="st-group st-views" role="group" aria-label="Góc nhìn">
              {VIEWS.map((v) => (
                <button key={v.id} type="button" aria-pressed={view.id === v.id} onClick={() => setView((c) => ({ id: v.id, nonce: c.nonce + 1 }))}>{v.label}</button>
              ))}
            </div>
          )}
          <p className="st-tip">
            {selected ? 'Kéo món đồ để dời, kéo chấm cam để xoay.' : 'Kéo để xoay bể, cuộn để lại gần, bấm vào đá hoặc cây để chỉnh.'}
          </p>
        </div>
      </div>

      <footer className="st-bar">
        <div className="st-facts">
          <span>{tank.cm.join(' × ')} cm</span>
          <span>{tank.liters} lít</span>
          <BioChip bio={bio} hasFish={swimming > 0} onClick={() => { setStep('fish'); setViewing(false); }} />
        </div>
        <button type="button" className="st-total" aria-expanded={showBill} onClick={() => setShowBill((v) => !v)}>
          <small>Tạm tính <ChevronUp size={14} /></small>
          <b>{vnd(total)}</b>
        </button>
        <button type="button" className="st-btn st-save" onClick={handleSave} disabled={saving}>
          {saving ? <Loader2 size={18} className="spin" /> : <Share2 size={18} />}<span>{saving ? 'Đang lưu' : 'Lưu và chia sẻ'}</span>
        </button>
        <button type="button" className="st-btn st-buy" onClick={handleAddToCart}><ShoppingCart size={18} /><span>Thêm vào giỏ</span></button>

        {showBill && (
          <div className="st-bill" role="region" aria-label="Chi tiết giá">
            <ul>
              {lines.map((l) => (
                <li key={l.sku}><span>{l.label}{l.quantity > 1 && ` × ${l.quantity}`}</span><span>{vnd(priceOf(l.sku) * l.quantity)}</span></li>
              ))}
            </ul>
            <p>Chưa gồm phí giao hàng. Giá cuối được xác nhận khi đặt.</p>
          </div>
        )}
      </footer>

      {shareUrl && (
        <div className="st-modal" role="dialog" aria-modal="true" aria-labelledby="st-share-title" onClick={() => setShareUrl(null)}
          onKeyDown={(e) => { if (e.key === 'Escape') setShareUrl(null); }}>
          <div onClick={(e) => e.stopPropagation()}>
            <button type="button" className="st-modal-x" aria-label="Đóng" onClick={() => setShareUrl(null)}><X size={20} /></button>
            <h2 id="st-share-title">Đã lưu “{displayName}”</h2>
            <p>Ai có link này đều xem được bể của bạn ở dạng 3D và chỉnh thành bản riêng của họ.</p>
            <div className="st-share">
              <input readOnly value={shareUrl} aria-label="Link chia sẻ" onFocus={(e) => e.target.select()} />
              <button type="button" className="st-btn st-buy" autoFocus onClick={copyShare}><Copy size={16} /><span>Sao chép link</span></button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

function Thumb({ src }: { src?: string }) {
  return <span className="st-thumb">{src && <img src={src} alt="" draggable={false} />}</span>;
}

function Choice({ on, onClick, media, title, note, price }: {
  on: boolean; onClick: () => void; media?: React.ReactNode; title: string; note: string; price?: string;
}) {
  return (
    <button type="button" role="radio" aria-checked={on} className="st-choice" onClick={onClick}>
      {media}
      <span><b>{title}</b><small>{note}</small>{price && <span className="st-price">{price}</span>}</span>
    </button>
  );
}

/** Bấm để thêm; dùng chuột kéo ra khỏi thẻ để tự chọn chỗ đặt trong bể. */
function DecorCard({ kind, thumb, price, onAdd, onDragStart }: {
  kind: DecorKind; thumb?: string; price: string; onAdd: () => void; onDragStart: () => void;
}) {
  const dragged = useRef(false);
  const onPointerDown = (e: React.PointerEvent) => {
    dragged.current = false;
    if (e.pointerType === 'touch' || e.button !== 0) return;
    const { clientX, clientY } = e;
    const move = (ev: PointerEvent) => {
      if (Math.hypot(ev.clientX - clientX, ev.clientY - clientY) < 8) return;
      dragged.current = true;
      done();
      onDragStart();
    };
    const done = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', done);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', done);
  };
  return (
    <button type="button" className="st-choice st-drag" onPointerDown={onPointerDown} onClick={() => { if (!dragged.current) onAdd(); }}
      aria-label={`Thêm ${DECOR[kind].label} vào bể`}>
      <Thumb src={thumb} />
      <span><b>{DECOR[kind].label}</b><small>{DECOR[kind].note}</small><span className="st-price">{price}</span></span>
      <Plus size={18} className="st-plus" />
    </button>
  );
}

type Bio = { state: 'idle' | 'checking' | 'done' | 'offline'; result: CompatibilityResult | null };

function BioChip({ bio, hasFish, onClick }: { bio: Bio; hasFish: boolean; onClick: () => void }) {
  const r = bio.result;
  const [tone, text] = !hasFish ? ['', 'Chưa có cá']
    : bio.state === 'offline' ? ['', 'Chưa kiểm tra được cá']
      : !r ? ['', 'Đang kiểm tra cá']
        : r.isCompatible && r.warnings.length === 0 ? ['is-ok', 'Cá hợp với bể']
          : ['is-warn', `${r.warnings.length} lưu ý về cá`];
  return (
    <button type="button" className={`st-bio-chip ${tone}`} onClick={onClick}>
      {tone === 'is-ok' ? <CheckCircle2 size={16} /> : tone === 'is-warn' ? <AlertTriangle size={16} /> : <FishIcon size={16} />}{text}
    </button>
  );
}

function BioReport({ bio, hasFish }: { bio: Bio; hasFish: boolean }) {
  if (!hasFish) return null;
  if (bio.state === 'offline') return <p className="st-note">Chưa kết nối được máy chủ để kiểm tra các loài có hợp nhau không. Bạn vẫn thiết kế tiếp được.</p>;
  const r = bio.result;
  if (!r) return <p className="st-note">Đang kiểm tra các loài với bể này.</p>;
  const load = r.maxBioLoadCapacity > 0 ? r.totalBioLoad / r.maxBioLoadCapacity : 0;
  const good = r.isCompatible && r.warnings.length === 0;
  return (
    <div className={`st-bio ${good ? 'is-ok' : 'is-warn'}`} role="status">
      <b>{good ? 'Các loài này sống hợp với nhau và với bể' : 'Nên chỉnh lại trước khi mua'}</b>
      {r.warnings.length > 0 && <ul>{r.warnings.map((w) => <li key={w}>{w}</li>)}</ul>}
      <div className="st-load">
        <span>Mật độ cá</span>
        <i><u style={{ width: `${Math.min(100, load * 100)}%` }} /></i>
        <span>{Math.round(load * 100)}%</span>
      </div>
      {r.isCompatible && <small>Giữ nước ở pH {r.recommendedPhRange}, {r.recommendedTempRange}.</small>}
    </div>
  );
}
