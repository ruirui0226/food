import React, {useEffect, useRef, useState} from 'react';
import {
  ClipboardPaste,
  ImagePlus,
  Mic,
  Square,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {useMediaObjectUrl} from '../../hooks/useMediaObjectUrl';
import {saveAudioMedia, saveImageMedia} from '../../services/mediaStorage';
import type {
  DifficultyLevel,
  Inspiration,
  InspirationContentType,
  InspirationSource,
  InspirationStatus,
} from '../../types/models';
import {MediaImage} from '../layout/MediaImage';
import {useToast} from '../layout/ToastContext';

interface AddInspirationSheetProps {
  open: boolean;
  editingItem: Inspiration | null;
  onClose: () => void;
  onSave: (item: Inspiration) => Promise<void>;
}

const SOURCES: InspirationSource[] = [
  '小红书',
  'TikTok',
  'Instagram',
  'Pinterest',
  'YouTube',
  '网页',
  '原创',
];

const CONTENT_TYPES: Array<{id: InspirationContentType; label: string}> = [
  {id: 'image', label: '图片'},
  {id: 'screenshot', label: '手机截图'},
  {id: 'link', label: '网页链接'},
  {id: 'video_link', label: '视频链接'},
  {id: 'recipe', label: '整理食谱'},
  {id: 'text', label: '纯文字'},
  {id: 'voice_note', label: '语音笔记'},
];

const CATEGORIES = ['烘焙甜品', '咖啡饮品', '家常料理', '早午餐', '轻食沙拉', '节日菜单', '其他'];

function detectPlatformFromUrl(url: string): InspirationSource | null {
  const lower = url.toLowerCase();
  if (lower.includes('xiaohongshu') || lower.includes('xhslink')) return '小红书';
  if (lower.includes('tiktok') || lower.includes('douyin')) return 'TikTok';
  if (lower.includes('instagram')) return 'Instagram';
  if (lower.includes('pinterest') || lower.includes('pin.it')) return 'Pinterest';
  if (lower.includes('youtube') || lower.includes('youtu.be')) return 'YouTube';
  if (lower.startsWith('http://') || lower.startsWith('https://')) return '网页';
  return null;
}

export const AddInspirationSheet: React.FC<AddInspirationSheetProps> = ({
  open,
  editingItem,
  onClose,
  onSave,
}) => {
  const {showToast} = useToast();
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  const [title, setTitle] = useState('');
  const [contentType, setContentType] = useState<InspirationContentType>('image');
  const [sourcePlatform, setSourcePlatform] = useState<InspirationSource>('小红书');
  const [sourceUrl, setSourceUrl] = useState('');
  const [category, setCategory] = useState('烘焙甜品');
  const [tagsText, setTagsText] = useState('');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('easy');
  const [estimatedMinutes, setEstimatedMinutes] = useState('30');
  const [status, setStatus] = useState<InspirationStatus>('want');
  const [textNotes, setTextNotes] = useState('');
  const [coverMediaId, setCoverMediaId] = useState<string | undefined>(undefined);
  const [extraMediaIds, setExtraMediaIds] = useState<string[]>([]);
  const [voiceMediaId, setVoiceMediaId] = useState<string | undefined>(undefined);
  const [isOfflineReady, setIsOfflineReady] = useState(true);

  const [isRecording, setIsRecording] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const voicePreviewUrl = useMediaObjectUrl(voiceMediaId);

  useEffect(() => {
    if (!open) return;
    setFormError(null);
    setIsRecording(false);
    setRecordingSec(0);
    if (editingItem) {
      setTitle(editingItem.title);
      setContentType(editingItem.contentType);
      setSourcePlatform(editingItem.sourcePlatform);
      setSourceUrl(editingItem.sourceUrl ?? '');
      setCategory(editingItem.category || '烘焙甜品');
      setTagsText(editingItem.tags.join('、'));
      setDifficulty(editingItem.difficulty);
      setEstimatedMinutes(String(editingItem.estimatedMinutes || 30));
      setStatus(editingItem.status);
      setTextNotes(editingItem.textNotes || '');
      setCoverMediaId(editingItem.coverMediaId);
      setExtraMediaIds(editingItem.extraMediaIds ?? []);
      setVoiceMediaId(editingItem.voiceMediaId);
      setIsOfflineReady(editingItem.isOfflineReady);
    } else {
      setTitle('');
      setContentType('image');
      setSourcePlatform('小红书');
      setSourceUrl('');
      setCategory('烘焙甜品');
      setTagsText('');
      setDifficulty('easy');
      setEstimatedMinutes('30');
      setStatus('want');
      setTextNotes('');
      setCoverMediaId(undefined);
      setExtraMediaIds([]);
      setVoiceMediaId(undefined);
      setIsOfflineReady(false);
    }
  }, [open, editingItem]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (recorderRef.current && recorderRef.current.state === 'recording') {
        recorderRef.current.stop();
      }
    };
  }, []);

  if (!open) return null;

  const handlePasteLink = async () => {
    try {
      if (!navigator.clipboard?.readText) {
        showToast('当前环境不支持一键读取剪贴板，请直接长按粘贴到输入框。', 'info');
        return;
      }
      const text = (await navigator.clipboard.readText()).trim();
      if (!text) {
        showToast('剪贴板里没有内容。', 'info');
        return;
      }
      const urlMatch = text.match(/https?:\/\/[^\s]+/i);
      const extracted = urlMatch ? urlMatch[0] : text;
      setSourceUrl(extracted);
      const detected = detectPlatformFromUrl(extracted);
      if (detected) setSourcePlatform(detected);
      if (!title.trim() && text !== extracted) {
        setTitle(text.replace(extracted, '').trim().slice(0, 32));
      }
      showToast('已粘贴并识别链接来源。');
    } catch {
      showToast('请长按输入框手动粘贴链接。', 'info');
    }
  };

  const handleUrlChange = (val: string) => {
    setSourceUrl(val);
    const detected = detectPlatformFromUrl(val);
    if (detected) setSourcePlatform(detected);
  };

  const handleSelectImages = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;

    setUploading(true);
    try {
      const savedIds: string[] = [];
      for (const file of files) {
        const asset = await saveImageMedia(file);
        savedIds.push(asset.id);
      }
      if (!coverMediaId && savedIds.length > 0) {
        setCoverMediaId(savedIds[0]);
        setExtraMediaIds((prev) => [...prev, ...savedIds.slice(1)]);
      } else {
        setExtraMediaIds((prev) => [...prev, ...savedIds]);
      }
      setIsOfflineReady(true);
      showToast(`已压缩并本地保存 ${savedIds.length} 张图片。`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '图片保存失败', 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleStartRecording = async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      showToast('当前浏览器不支持直接录音，你可以点击右侧上传音频文件。', 'info');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({audio: true});
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        if (timerRef.current) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }
        setIsRecording(false);
        const blob = new Blob(chunksRef.current, {type: recorder.mimeType || 'audio/webm'});
        if (blob.size > 0) {
          const asset = await saveAudioMedia(blob, `voice-${Date.now()}.webm`);
          setVoiceMediaId(asset.id);
          setIsOfflineReady(true);
          showToast('语音笔记已保存到本地手账。');
        }
      };
      recorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      setRecordingSec(0);
      timerRef.current = window.setInterval(() => {
        setRecordingSec((s) => s + 1);
      }, 1000);
    } catch {
      showToast('未获得麦克风权限，可改用上传本地音频或填写文字备注。', 'error');
    }
  };

  const handleStopRecording = () => {
    if (recorderRef.current && recorderRef.current.state === 'recording') {
      recorderRef.current.stop();
    }
  };

  const handleUploadAudio = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const asset = await saveAudioMedia(file, file.name);
      setVoiceMediaId(asset.id);
      setIsOfflineReady(true);
      showToast('已保存本地音频笔记。');
    } catch {
      showToast('音频保存失败', 'error');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setFormError('请填写美食灵感名称。');
      return;
    }

    setSaving(true);
    setFormError(null);
    try {
      const now = new Date().toISOString();
      const hasLocalMediaOrNotes = Boolean(
        coverMediaId || voiceMediaId || extraMediaIds.length > 0 || textNotes.trim().length > 10,
      );
      const tags = tagsText
        .split(/[,，、\s]+/)
        .map((t) => t.trim())
        .filter(Boolean);

      const item: Inspiration = {
        id: editingItem?.id ?? `insp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title: trimmedTitle,
        coverMediaId,
        sourcePlatform,
        sourceUrl: sourceUrl.trim() || undefined,
        contentType,
        textNotes: textNotes.trim(),
        voiceMediaId,
        extraMediaIds,
        category,
        tags,
        difficulty,
        estimatedMinutes: Math.max(5, Number(estimatedMinutes) || 30),
        status,
        isOfflineReady: isOfflineReady || hasLocalMediaOrNotes,
        linkedRecipeId: editingItem?.linkedRecipeId,
        createdAt: editingItem?.createdAt ?? now,
        updatedAt: now,
        syncVersion: (editingItem?.syncVersion ?? 0) + 1,
      };
      await onSave(item);
      onClose();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : '保存灵感失败');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#46382F]/45 backdrop-blur-[2px] md:items-center md:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={editingItem ? '编辑美食灵感' : '记录新的美食灵感'}
    >
      <div className="max-h-[92dvh] w-full max-w-3xl overflow-y-auto rounded-t-3xl border border-[#E8DED0] bg-[#FFFDF8] p-5 pb-8 shadow-xl md:rounded-2xl md:p-6">
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[#E8DED0] md:hidden" />

        <div className="flex items-center justify-between border-b border-[#E8DED0] pb-3.5">
          <div>
            <h2 className="font-serif-display text-xl font-semibold text-[#46382F]">
              {editingItem ? '编辑美食灵感' : '收下新灵感'}
            </h2>
            <p className="mt-0.5 text-xs text-[#897B6D]">
              支持保存原链接、上传截图/照片或录制语音笔记，不绕过原平台版权下载限制。
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="flex h-11 w-11 items-center justify-center rounded-xl text-[#897B6D] hover:bg-[#EFE8DC]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-5">
          {formError && (
            <div className="rounded-xl border border-[#C47861]/45 bg-[#C47861]/10 px-3.5 py-2.5 text-xs font-medium text-[#C47861]">
              {formError}
            </div>
          )}

          {/* 平板双栏：左媒介采集，右归档文本 */}
          <div className="grid grid-cols-1 gap-5 md:grid-cols-12">
            {/* 左列：图片、链接、语音笔记 */}
            <div className="space-y-4 md:col-span-5">
              <div>
                <div className="mb-1.5 text-xs font-semibold text-[#80654F]">封面与离线图片</div>
                {coverMediaId ? (
                  <div className="space-y-2">
                    <MediaImage mediaId={coverMediaId} alt={title || '灵感封面'} />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => imageInputRef.current?.click()}
                        className="min-h-[38px] rounded-xl border border-[#E8DED0] bg-[#F7F2E9] px-3 text-xs font-medium text-[#46382F]"
                      >
                        + 再加图片 ({1 + extraMediaIds.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setCoverMediaId(extraMediaIds[0]);
                          setExtraMediaIds((prev) => prev.slice(1));
                        }}
                        className="min-h-[38px] rounded-xl border border-[#E8DED0] px-3 text-xs text-[#C47861]"
                      >
                        移除封面
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => imageInputRef.current?.click()}
                    className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-[#80654F]/45 bg-[#F7F2E9] p-4 text-center hover:bg-[#EFE8DC]/70"
                  >
                    <ImagePlus className="h-6 w-6 text-[#80654F]" />
                    <span className="text-xs font-medium text-[#46382F]">
                      {uploading ? '正在压缩存入本地...' : '上传美食照片或手机截图'}
                    </span>
                    <span className="text-[11px] text-[#897B6D]">自动压缩后保存在本地离线查看</span>
                  </button>
                )}
                <input
                  ref={imageInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleSelectImages}
                  className="hidden"
                />
              </div>

              {/* 语音笔记 */}
              <div className="rounded-2xl border border-[#E8DED0] bg-[#F7F2E9]/70 p-3.5">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#80654F]">语音备忘笔记</span>
                  {isRecording && (
                    <span className="font-mono-num text-xs font-semibold text-[#C47861]">
                      录音中 {recordingSec}s
                    </span>
                  )}
                </div>

                {voicePreviewUrl ? (
                  <div className="space-y-2">
                    <audio controls src={voicePreviewUrl} className="h-10 w-full" />
                    <button
                      type="button"
                      onClick={() => setVoiceMediaId(undefined)}
                      className="inline-flex min-h-[36px] items-center gap-1 text-xs text-[#C47861]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>删除语音笔记</span>
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {!isRecording ? (
                      <button
                        type="button"
                        onClick={handleStartRecording}
                        className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#80654F] px-3 text-xs font-medium text-[#FFFDF8]"
                      >
                        <Mic className="h-4 w-4" />
                        <span>录一段语音</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleStopRecording}
                        className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#C47861] px-3 text-xs font-medium text-[#FFFDF8]"
                      >
                        <Square className="h-3.5 w-3.5" />
                        <span>停止并保存</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => audioInputRef.current?.click()}
                      className="inline-flex min-h-[42px] items-center justify-center gap-1 rounded-xl border border-[#E8DED0] bg-[#FFFDF8] px-3 text-xs font-medium text-[#46382F]"
                    >
                      <Upload className="h-3.5 w-3.5 text-[#80654F]" />
                      <span>传音频</span>
                    </button>
                  </div>
                )}

                <input
                  ref={audioInputRef}
                  type="file"
                  accept="audio/*"
                  onChange={handleUploadAudio}
                  className="hidden"
                />
              </div>

              {/* 离线可用状态提示 */}
              <label className="flex min-h-[44px] cursor-pointer items-start gap-2.5 rounded-xl border border-[#E8DED0] bg-[#F7F2E9]/70 p-3">
                <input
                  type="checkbox"
                  checked={isOfflineReady}
                  onChange={(e) => setIsOfflineReady(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[#80654F]"
                />
                <div className="text-xs leading-relaxed text-[#46382F]">
                  <span className="font-medium">标记为「已备好离线制作资料」</span>
                  <div className="text-[11px] text-[#897B6D]">
                    {sourceUrl && !coverMediaId && !textNotes.trim()
                      ? '目前仅保存了外链，断网时无法播放原视频，建议补充截图或文字步骤。'
                      : '已附带图片、语音或整理文字时可离线直接查看。'}
                  </div>
                </div>
              </label>
            </div>

            {/* 右列：标题、链接、分类与手账笔记 */}
            <div className="space-y-4 md:col-span-7">
              <div>
                <label htmlFor="insp-title" className="mb-1 block text-xs text-[#897B6D]">
                  美食名称 *
                </label>
                <input
                  id="insp-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="例如：焦糖海盐可颂华夫饼"
                  className="min-h-[44px] w-full rounded-xl border border-[#E8DED0] bg-[#EFE8DC]/60 px-3.5 text-sm text-[#46382F] placeholder:text-[#897B6D]"
                />
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label htmlFor="insp-url" className="text-xs text-[#897B6D]">
                    原始来源链接（视频或图文链接）
                  </label>
                  <button
                    type="button"
                    onClick={handlePasteLink}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#80654F] hover:underline"
                  >
                    <ClipboardPaste className="h-3.5 w-3.5" />
                    <span>粘贴剪贴板</span>
                  </button>
                </div>
                <input
                  id="insp-url"
                  type="url"
                  value={sourceUrl}
                  onChange={(e) => handleUrlChange(e.target.value)}
                  placeholder="https://..."
                  className="min-h-[44px] w-full rounded-xl border border-[#E8DED0] bg-[#EFE8DC]/60 px-3.5 text-sm text-[#46382F] placeholder:text-[#897B6D]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="insp-source" className="mb-1 block text-xs text-[#897B6D]">
                    来源平台
                  </label>
                  <select
                    id="insp-source"
                    value={sourcePlatform}
                    onChange={(e) => setSourcePlatform(e.target.value as InspirationSource)}
                    className="min-h-[44px] w-full rounded-xl border border-[#E8DED0] bg-[#EFE8DC]/60 px-3 text-sm text-[#46382F]"
                  >
                    {SOURCES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="insp-type" className="mb-1 block text-xs text-[#897B6D]">
                    介质类型
                  </label>
                  <select
                    id="insp-type"
                    value={contentType}
                    onChange={(e) => setContentType(e.target.value as InspirationContentType)}
                    className="min-h-[44px] w-full rounded-xl border border-[#E8DED0] bg-[#EFE8DC]/60 px-3 text-sm text-[#46382F]"
                  >
                    {CONTENT_TYPES.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label htmlFor="insp-cat" className="mb-1 block text-xs text-[#897B6D]">
                    分类
                  </label>
                  <select
                    id="insp-cat"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-[#E8DED0] bg-[#EFE8DC]/60 px-2.5 text-xs text-[#46382F]"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="insp-diff" className="mb-1 block text-xs text-[#897B6D]">
                    难度
                  </label>
                  <select
                    id="insp-diff"
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value as DifficultyLevel)}
                    className="min-h-[44px] w-full rounded-xl border border-[#E8DED0] bg-[#EFE8DC]/60 px-2.5 text-xs text-[#46382F]"
                  >
                    <option value="easy">简单上手</option>
                    <option value="medium">中等</option>
                    <option value="hard">进阶挑战</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="insp-mins" className="mb-1 block text-xs text-[#897B6D]">
                    预计耗时(分)
                  </label>
                  <input
                    id="insp-mins"
                    type="number"
                    min={5}
                    max={600}
                    value={estimatedMinutes}
                    onChange={(e) => setEstimatedMinutes(e.target.value)}
                    className="font-mono-num min-h-[44px] w-full rounded-xl border border-[#E8DED0] bg-[#EFE8DC]/60 px-3 text-sm text-[#46382F]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="insp-tags" className="mb-1 block text-xs text-[#897B6D]">
                    标签（逗号或顿号分隔）
                  </label>
                  <input
                    id="insp-tags"
                    type="text"
                    value={tagsText}
                    onChange={(e) => setTagsText(e.target.value)}
                    placeholder="减糖、早午餐、脆皮"
                    className="min-h-[44px] w-full rounded-xl border border-[#E8DED0] bg-[#EFE8DC]/60 px-3.5 text-sm text-[#46382F] placeholder:text-[#897B6D]"
                  />
                </div>
                <div>
                  <label htmlFor="insp-status" className="mb-1 block text-xs text-[#897B6D]">
                    当前状态
                  </label>
                  <select
                    id="insp-status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as InspirationStatus)}
                    className="min-h-[44px] w-full rounded-xl border border-[#E8DED0] bg-[#EFE8DC]/60 px-3 text-sm text-[#46382F]"
                  >
                    <option value="want">想做</option>
                    <option value="preparing">准备中</option>
                    <option value="cooking">制作中</option>
                    <option value="done">已完成</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="insp-notes" className="mb-1 block text-xs text-[#897B6D]">
                  个人整理的文字步骤 / 关键技巧备注
                </label>
                <textarea
                  id="insp-notes"
                  rows={4}
                  value={textNotes}
                  onChange={(e) => setTextNotes(e.target.value)}
                  placeholder="写下食材比例、避坑要点或自己整理好的步骤..."
                  className="w-full rounded-xl border border-[#E8DED0] bg-[#EFE8DC]/60 px-3.5 py-2.5 text-sm leading-relaxed text-[#46382F] placeholder:text-[#897B6D]"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-[#E8DED0] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-xl border border-[#E8DED0] bg-[#FFFDF8] px-5 py-2 text-sm font-medium text-[#46382F] hover:bg-[#EFE8DC]"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={saving || uploading}
              className="min-h-[44px] rounded-xl bg-[#80654F] px-6 py-2 text-sm font-medium text-[#FFFDF8] hover:bg-[#6E5643] disabled:opacity-50"
            >
              {saving ? '保存中...' : '保存灵感'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
