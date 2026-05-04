import React, { useRef, useState } from 'react';
import { AlertCircle, Plus, Trash2, X, Zap } from 'lucide-react';
import { useProjectEditorContext } from '../../contexts/ProjectEditorContext';
import { getVisualStyleDefinition, visualStyleDefinitions } from '../../lib/visualStyles';

const CTA_OPTIONS: { value: string; label: string }[] = [
  { value: 'shop_now', label: 'Mua ngay' },
  { value: 'learn_more', label: 'Tìm hiểu thêm' },
  { value: 'add_to_cart', label: 'Thêm vào giỏ' },
  { value: 'swipe_up', label: 'Vuốt lên' },
  { value: 'link_in_bio', label: 'Link trong bio' },
  { value: 'comment', label: 'Bình luận' },
  { value: 'save', label: 'Lưu bài' },
];

function ChipInput({
  value,
  onChange,
  placeholder,
  chipColor,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  chipColor: string;
}) {
  const [inputVal, setInputVal] = useState('');
  const chips = value ? value.split(',').map(s => s.trim()).filter(Boolean) : [];

  const addChip = (raw: string) => {
    const newChip = raw.trim();
    if (!newChip) return;
    const next = [...chips, newChip].join(', ');
    onChange(next);
    setInputVal('');
  };

  const removeChip = (idx: number) => {
    const next = chips.filter((_, i) => i !== idx).join(', ');
    onChange(next);
  };

  return (
    <div className="flex flex-wrap gap-1.5 min-h-10 bg-black/40 border border-white/5 rounded-lg p-2 focus-within:border-accent-emerald transition-colors">
      {chips.map((chip, i) => (
        <span key={i} className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium ${chipColor}`}>
          {chip}
          <button type="button" onClick={() => removeChip(i)} className="opacity-60 hover:opacity-100">
            <X size={10} />
          </button>
        </span>
      ))}
      <input
        value={inputVal}
        onChange={e => setInputVal(e.target.value)}
        onKeyDown={e => {
          if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addChip(inputVal); }
          if (e.key === 'Backspace' && !inputVal && chips.length > 0) removeChip(chips.length - 1);
        }}
        onBlur={() => { if (inputVal) addChip(inputVal); }}
        placeholder={chips.length === 0 ? placeholder : 'Nhập rồi Enter...'}
        className="flex-1 min-w-25 bg-transparent text-xs text-slate-300 outline-none placeholder:text-slate-600"
      />
    </div>
  );
}

const groupedVisualStyles = visualStyleDefinitions.reduce<Record<string, typeof visualStyleDefinitions>>((groups, style) => {
  if (!groups[style.family]) groups[style.family] = [];
  groups[style.family].push(style);
  return groups;
}, {});

export function InputStep() {
  const {
    productDesc, setProductDesc,
    productImages, setProductImages,
    influencerImages, setInfluencerImages,
    aspectRatio, setAspectRatio,
    visualStyle, setVisualStyle,
    isGenerating, handleGenerateScript,
    setAssetPickerType, setIsAssetPickerOpen,
    handleProjectFileUpload,
    brandId, setBrandId,
    campaignId, setCampaignId,
    productCategoryId, setProductCategoryId,
    targetAudience, setTargetAudience,
    offerSummary, setOfferSummary,
    ctaType, setCtaType,
    trustAngle, setTrustAngle,
    proofAngle, setProofAngle,
    toneOfVoice, setToneOfVoice,
    mustSay, setMustSay,
    mustAvoid, setMustAvoid,
    brands, campaigns, categories,
    strategyResolved, handleResolveStrategy, isResolvingStrategy,
    strategySnapshot,
  } = useProjectEditorContext();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const kolInputRef = useRef<HTMLInputElement>(null);
  const selectedStyle = getVisualStyleDefinition(visualStyle);
  const contentPackage = (strategySnapshot?.contentPackage || null) as Record<string, unknown> | null;
  const canGenerateScenePlans =
    strategyResolved
    && !!productDesc
    && productImages.length > 0
    && influencerImages.length > 0
    && !isGenerating;

  // Validation hints for Bước 1
  const step1Blocked = !productDesc || productImages.length === 0 || influencerImages.length === 0;
  const step1BlockReason = !productDesc
    ? 'Chưa có mô tả sản phẩm'
    : productImages.length === 0
      ? 'Chưa có ảnh sản phẩm'
      : influencerImages.length === 0
        ? 'Chưa có ảnh influencer'
        : null;

  const generationHint = !strategyResolved
    ? 'Hãy phân tích chiến lược trước để hệ thống chốt playbook, template và persona rồi mới lập scene plan.'
    : influencerImages.length === 0
      ? 'Hãy thêm ít nhất một ảnh influencer/persona để storyboard bám đúng khuôn mặt, tóc và phong cách.'
      : 'Scene plan sẽ được tạo từ chiến lược đã chốt và các ảnh tham chiếu đã gắn cho project.';

  return (
    <div className="grid grid-cols-12 gap-6 h-full">
      {/* Left column: Brief + Strategy */}
      <div className="col-span-7 space-y-5 flex flex-col overflow-y-auto pr-2">
        {/* Strategy analysis */}
        <section className="bg-white/5 border border-white/10 rounded-2xl p-5 backdrop-blur-md space-y-4">
          <div className="flex items-center gap-2">
            <span className="w-5 h-5 rounded-full bg-accent-emerald/20 border border-accent-emerald/40 text-accent-emerald text-[9px] font-black flex items-center justify-center">1</span>
            <h3 className="text-[10px] font-bold uppercase tracking-widest text-accent-emerald">Phân tích chiến lược</h3>
            {strategyResolved && <span className="ml-auto text-[9px] font-bold text-accent-emerald uppercase">Đã chốt</span>}
          </div>

          {step1Blocked && (
            <div className="flex items-center gap-2 rounded-lg border border-amber-500/20 bg-amber-500/10 px-3 py-2">
              <AlertCircle size={12} className="text-amber-400 shrink-0" />
              <p className="text-[10px] text-amber-300">{step1BlockReason} — cần điền trước khi phân tích</p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            {/* <div>
              <label className="text-[9px] uppercase text-slate-500 tracking-wider mb-1 block">Thương hiệu</label>
              <select value={brandId} onChange={e => setBrandId(e.target.value)} className="w-full bg-black/40 border border-white/5 rounded-lg p-2 text-xs text-slate-300 focus:border-accent-emerald outline-none">
                <option value="">-- Chọn --</option>
                {brands.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </div>
            <div>
              <label className="text-[9px] uppercase text-slate-500 tracking-wider mb-1 block">Chiến dịch</label>
              <select value={campaignId} onChange={e => setCampaignId(e.target.value)} className="w-full bg-black/40 border border-white/5 rounded-lg p-2 text-xs text-slate-300 focus:border-accent-emerald outline-none">
                <option value="">-- Chọn --</option>
                {campaigns.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div> */}
            <div>
              <label className="text-[9px] uppercase text-slate-500 tracking-wider mb-1 block">Ngành hàng</label>
              <select value={productCategoryId} onChange={e => setProductCategoryId(e.target.value)} className="w-full bg-black/40 border border-white/5 rounded-lg p-2 text-xs text-slate-300 focus:border-accent-emerald outline-none">
                <option value="">-- Chọn --</option>
                {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="text-[9px] uppercase text-slate-500 tracking-wider mb-1 block">CTA</label>
              <select value={ctaType} onChange={e => setCtaType(e.target.value)} className="w-full bg-black/40 border border-white/5 rounded-lg p-2 text-xs text-slate-300 focus:border-accent-emerald outline-none">
                <option value="">-- Chọn --</option>
                {CTA_OPTIONS.map(opt => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </div>
          </div>

          <input value={targetAudience} onChange={e => setTargetAudience(e.target.value)} placeholder="Tệp khách hàng mục tiêu (ví dụ: nữ 18-25, Gen Z, yêu thời trang)" className="w-full bg-black/40 border border-white/5 rounded-lg p-2 text-xs text-slate-300 focus:border-accent-emerald outline-none" />
          <input value={offerSummary} onChange={e => setOfferSummary(e.target.value)} placeholder="Ưu đãi (ví dụ: giảm 30%, miễn phí vận chuyển)" className="w-full bg-black/40 border border-white/5 rounded-lg p-2 text-xs text-slate-300 focus:border-accent-emerald outline-none" />

          <div className="grid grid-cols-2 gap-3">
            <input value={trustAngle} onChange={e => setTrustAngle(e.target.value)} placeholder="Góc độ tạo niềm tin" className="bg-black/40 border border-white/5 rounded-lg p-2 text-xs text-slate-300 focus:border-accent-emerald outline-none" />
            <input value={proofAngle} onChange={e => setProofAngle(e.target.value)} placeholder="Góc độ bằng chứng" className="bg-black/40 border border-white/5 rounded-lg p-2 text-xs text-slate-300 focus:border-accent-emerald outline-none" />
          </div>
          <input value={toneOfVoice} onChange={e => setToneOfVoice(e.target.value)} placeholder="Giọng điệu (ví dụ: năng động, gần gũi, chuyên gia)" className="w-full bg-black/40 border border-white/5 rounded-lg p-2 text-xs text-slate-300 focus:border-accent-emerald outline-none" />

          <div className="space-y-1">
            <label className="text-[9px] uppercase text-slate-500 tracking-wider block">Thông điệp bắt buộc</label>
            <ChipInput value={mustSay} onChange={setMustSay} placeholder="Nhập rồi Enter để thêm..." chipColor="bg-emerald-500/10 border border-emerald-500/30 text-emerald-200" />
          </div>
          <div className="space-y-1">
            <label className="text-[9px] uppercase text-slate-500 tracking-wider block">Nội dung cần tránh</label>
            <ChipInput value={mustAvoid} onChange={setMustAvoid} placeholder="Nhập rồi Enter để thêm..." chipColor="bg-red-500/10 border border-red-500/30 text-red-200" />
          </div>

          <button
            disabled={isResolvingStrategy || isGenerating || step1Blocked}
            onClick={handleResolveStrategy}
            className="w-full py-3 bg-accent-emerald/20 border border-accent-emerald/40 hover:bg-accent-emerald/30 rounded-lg text-accent-emerald text-[10px] font-bold uppercase tracking-widest transition-all disabled:opacity-30 flex items-center justify-center gap-2"
          >
            <Zap size={14} />
            {isResolvingStrategy ? 'Đang phân tích chiến lược...' : 'Bước 1 — Phân tích brief & chiến lược'}
          </button>

          {strategyResolved && (
            <div className="rounded-xl border border-accent-emerald/20 bg-accent-emerald/5 p-4 space-y-3">
              <div className="text-[9px] uppercase tracking-[0.2em] text-accent-emerald font-black">Kết quả chiến lược</div>
              <div className="grid grid-cols-2 gap-3 text-[11px] text-slate-300">
                <div>
                  <div className="text-slate-500 uppercase tracking-widest text-[8px] mb-1">Playbook</div>
                  <div>{String(strategySnapshot?.playbookName || 'N/A')}</div>
                </div>
                <div>
                  <div className="text-slate-500 uppercase tracking-widest text-[8px] mb-1">Template</div>
                  <div>{String(strategySnapshot?.templateName || 'N/A')}</div>
                </div>
                <div>
                  <div className="text-slate-500 uppercase tracking-widest text-[8px] mb-1">Persona</div>
                  <div>{String(strategySnapshot?.personaName || 'N/A')}</div>
                </div>
                <div>
                  <div className="text-slate-500 uppercase tracking-widest text-[8px] mb-1">Compliance</div>
                  <div>{String(strategySnapshot?.complianceMode || 'N/A')}</div>
                </div>
              </div>
              {contentPackage && (
                <div className="space-y-2 border-t border-white/5 pt-3">
                  <div>
                    <div className="text-slate-500 uppercase tracking-widest text-[8px] mb-1">Góc nội dung</div>
                    <div className="text-xs text-white">{String(contentPackage.contentAngle || 'N/A')}</div>
                  </div>
                  <div>
                    <div className="text-slate-500 uppercase tracking-widest text-[8px] mb-1">Kiểu hook</div>
                    <div className="text-xs text-white">{String(contentPackage.hookStyle || 'N/A')}</div>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

                {/* Brief textarea */}
        <section className="bg-white/5 border border-white/10 rounded-2xl p-5 backdrop-blur-md space-y-4">
          <div className="flex items-center gap-2">
            <span className="w-5 h-5 rounded-full bg-accent-indigo/20 border border-accent-indigo/40 text-accent-indigo text-[9px] font-black flex items-center justify-center">2</span>
            <h3 className="text-[10px] font-bold uppercase tracking-widest text-accent-indigo">Mô tả & brief sáng tạo</h3>
            <span className="ml-auto text-[10px] font-mono text-slate-500">Bắt buộc</span>
          </div>
          <textarea
            value={productDesc}
            onChange={(e) => setProductDesc(e.target.value)}
            placeholder="Mô tả hook chính, lợi ích nổi bật, các bằng chứng thuyết phục và lý do sản phẩm này có thể chuyển đổi."
            className="w-full h-36 bg-black/40 border border-white/5 rounded-xl p-4 font-serif text-sm italic text-slate-300 focus:border-accent-indigo outline-none transition-all resize-none"
          />
          <button
            disabled={!canGenerateScenePlans}
            onClick={handleGenerateScript}
            className="w-full py-3 bg-accent-indigo/20 border border-accent-indigo/40 hover:bg-accent-indigo/30 rounded-lg text-accent-indigo text-[10px] font-bold uppercase tracking-widest transition-all disabled:opacity-30"
          >
            {isGenerating ? 'Đang tạo scene plan...' : 'Bước 2 — Tạo kịch bản & scene plan'}
          </button>
          <div className="rounded-xl border border-white/10 bg-black/20 p-3 text-[11px] text-slate-400 leading-relaxed">
            {generationHint}
          </div>
        </section>
      </div>

      {/* Right column: Assets + Platform + Visual Style */}
      <div className="col-span-5 space-y-5 flex flex-col overflow-y-auto pr-2">
        {/* Assets */}
        <section className="bg-white/5 border border-white/10 rounded-2xl p-5 backdrop-blur-md space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-[10px] font-bold uppercase tracking-widest text-accent-emerald">Kho assets</h3>
            <div className="text-[8px] uppercase tracking-widest text-slate-500">{productImages.length + influencerImages.length} refs</div>
          </div>

          <div className="space-y-4">
            <div className="space-y-2">
              <div className="flex justify-between items-end">
                <label className="text-[10px] uppercase text-slate-500 tracking-wider">Ảnh sản phẩm ({productImages.length})</label>
                <button onClick={() => { setAssetPickerType('product'); setIsAssetPickerOpen(true); }} className="text-[9px] font-bold text-accent-cyan uppercase tracking-widest hover:text-white transition-colors">Thư viện</button>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {productImages.map((img, i) => (
                  <div key={i} className="group relative aspect-square rounded-lg overflow-hidden border border-white/10 bg-slate-800">
                    <img src={img} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                    <button onClick={() => setProductImages(prev => prev.filter((_, idx) => idx !== i))} className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center text-red-500"><Trash2 size={16} /></button>
                  </div>
                ))}
                <button onClick={() => fileInputRef.current?.click()} className="aspect-square rounded-lg border-2 border-dashed border-white/10 flex flex-col items-center justify-center text-white/20 hover:text-accent-cyan hover:border-accent-cyan transition-colors group">
                  <Plus size={18} className="mb-1 group-hover:scale-110 transition-transform" />
                  <span className="text-[8px] uppercase tracking-wider font-bold">Tải lên</span>
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex justify-between items-end">
                <label className="text-[10px] uppercase text-slate-500 tracking-wider">Ảnh influencer ({influencerImages.length})</label>
                <button onClick={() => { setAssetPickerType('influencer'); setIsAssetPickerOpen(true); }} className="text-[9px] font-bold text-accent-cyan uppercase tracking-widest hover:text-white transition-colors">Thư viện</button>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {influencerImages.map((img, i) => (
                  <div key={i} className="group relative aspect-square rounded-lg overflow-hidden border border-white/10 bg-slate-800">
                    <img src={img} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                    <button onClick={() => setInfluencerImages(prev => prev.filter((_, idx) => idx !== i))} className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center text-red-500"><Trash2 size={16} /></button>
                  </div>
                ))}
                <button onClick={() => kolInputRef.current?.click()} className="aspect-square rounded-lg border-2 border-dashed border-white/10 flex flex-col items-center justify-center text-white/20 hover:text-accent-cyan hover:border-accent-cyan transition-colors group">
                  <Plus size={18} className="mb-1 group-hover:scale-110 transition-transform" />
                  <span className="text-[8px] uppercase tracking-wider font-bold">Tải lên</span>
                </button>
              </div>
            </div>
          </div>

          <input type="file" ref={fileInputRef} className="hidden" multiple accept="image/*" onChange={(e) => handleProjectFileUpload(e, 'product')} />
          <input type="file" ref={kolInputRef} className="hidden" multiple accept="image/*" onChange={(e) => handleProjectFileUpload(e, 'kol')} />
        </section>

        {/* Platform & ratio */}
        <section className="bg-white/5 border border-white/10 rounded-2xl p-5 backdrop-blur-md space-y-3">
          <h3 className="text-[10px] font-bold uppercase tracking-widest text-accent-cyan">Nền tảng & tỉ lệ</h3>
          <div className="grid grid-cols-3 gap-2">
            {[
              { ratio: '9:16', label: 'TikTok / Reels' },
              { ratio: '1:1', label: 'Instagram Grid' },
              { ratio: '16:9', label: 'YouTube' },
            ].map((opt) => (
              <button
                key={opt.ratio}
                onClick={() => setAspectRatio(opt.ratio)}
                className={`flex flex-col items-center justify-center p-3 rounded-xl border transition-all ${
                  aspectRatio === opt.ratio
                    ? 'bg-accent-cyan/10 border-accent-cyan text-accent-cyan'
                    : 'bg-white/5 border-white/5 text-slate-500 hover:border-white/20'
                }`}
              >
                <span className="text-[9px] font-black uppercase tracking-tighter">{opt.label}</span>
                <span className="text-[8px] font-mono mt-1 opacity-70">{opt.ratio}</span>
              </button>
            ))}
          </div>
        </section>

        {/* Visual style */}
        <section className="bg-white/5 border border-white/10 rounded-2xl p-5 backdrop-blur-md space-y-4 flex-1">
          <div className="flex justify-between items-center">
            <h3 className="text-[10px] font-bold uppercase tracking-widest text-accent-indigo">Phong cách hình ảnh</h3>
            <span className="text-[10px] font-mono text-slate-500">{selectedStyle.family}</span>
          </div>
          <div className="space-y-4 overflow-y-auto pr-1" style={{ maxHeight: '24rem' }}>
            {Object.entries(groupedVisualStyles).map(([family, styles]) => (
              <div key={family} className="space-y-2">
                <div className="text-[9px] font-black uppercase tracking-[0.2em] text-slate-500">{family}</div>
                <div className="grid grid-cols-1 gap-2">
                  {styles.map((style) => {
                    const isSelected = visualStyle === style.name;
                    return (
                      <button
                        key={style.name}
                        onClick={() => setVisualStyle(style.name)}
                        className={`text-left rounded-xl border overflow-hidden transition-all ${
                          isSelected
                            ? 'bg-accent-indigo/10 border-accent-indigo shadow-[0_0_20px_rgba(99,102,241,0.15)]'
                            : 'bg-white/5 border-white/5 hover:border-white/20'
                        }`}
                      >
                        <div className="px-3 py-2 flex items-center justify-between gap-2">
                          <div>
                            <h4 className="text-xs font-bold text-white">{style.name}</h4>
                            <p className="text-[10px] text-slate-400 leading-snug">{style.tagline}</p>
                          </div>
                          {isSelected && (
                            <span className="shrink-0 px-2 py-0.5 rounded-full bg-accent-indigo/20 border border-accent-indigo/40 text-[9px] font-black uppercase tracking-widest text-accent-indigo">
                              ✓
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}