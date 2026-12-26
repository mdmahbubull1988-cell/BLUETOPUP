import React, { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Link2,
  Loader2,
  Pencil,
  Play,
  Plus,
  Trash2,
  Upload,
  Video,
  X,
} from 'lucide-react';
import { auth } from '../firebase';
import type { TutorialVideo } from '../types';
import { parseTutorialVideoUrl } from '../utils/videoEmbed';

interface AdminTutorialsPanelProps {
  videos: TutorialVideo[];
  isProcessing: boolean;
  onSaveVideo: (video: Omit<TutorialVideo, 'updatedAt'>) => Promise<void>;
  onDeleteVideo: (videoId: string) => Promise<void>;
}

const MAX_VIDEO_BYTES = 25 * 1024 * 1024; // 25 MB

function formatDurationSeconds(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '';
  const total = Math.round(sec);
  const mins = Math.floor(total / 60);
  const rem = total % 60;
  return `${mins}:${rem.toString().padStart(2, '0')}`;
}

export const AdminTutorialsPanel: React.FC<AdminTutorialsPanelProps> = ({
  videos,
  isProcessing,
  onSaveVideo,
  onDeleteVideo,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [sourceMode, setSourceMode] = useState<'gallery' | 'link'>('gallery');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [duration, setDuration] = useState('');
  const [sortOrder, setSortOrder] = useState(String((videos.length + 1) * 10));
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<TutorialVideo | null>(null);

  // Gallery upload state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [pickedFile, setPickedFile] = useState<File | null>(null);
  const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadSuccess, setUploadSuccess] = useState(false);

  const parsedPreview = useMemo(() => parseTutorialVideoUrl(videoUrl), [videoUrl]);

  const clearPickedFile = () => {
    if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
    setPickedFile(null);
    setLocalPreviewUrl(null);
    setUploadProgress(0);
    setUploadSuccess(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setDescription('');
    setVideoUrl('');
    setDuration('');
    setSortOrder(String((videos.length + 1) * 10));
    setFormError(null);
    clearPickedFile();
  };

  const handleEdit = (v: TutorialVideo) => {
    setEditingId(v.id);
    setTitle(v.title);
    setDescription(v.description);
    setVideoUrl(v.videoUrl);
    setDuration(v.duration || '');
    setSortOrder(String(v.sortOrder));
    setFormError(null);
    clearPickedFile();
    setSourceMode('link');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleGalleryFileSelected = (fileList: FileList | null) => {
    setFormError(null);
    setUploadSuccess(false);
    const file = fileList?.[0];
    if (!file) return;

    if (
      !file.type.startsWith('video/') &&
      !/\.(mp4|webm|mov|ogg)$/i.test(file.name)
    ) {
      setFormError('অনুগ্রহ করে গ্যালারি থেকে একটি ভিডিও ফাইল (MP4, MOV, WebM) বাছুন।');
      return;
    }

    if (file.size > MAX_VIDEO_BYTES) {
      setFormError('ভিডিওটির সাইজ ২৫ MB-এর কম হতে হবে। ছোট বা কম্প্রেস করা ভিডিও বাছুন।');
      return;
    }

    if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
    const blobUrl = URL.createObjectURL(file);
    setPickedFile(file);
    setLocalPreviewUrl(blobUrl);
    setVideoUrl('');
    setUploadProgress(0);

    // Auto-detect video title from filename if blank
    if (!title.trim()) {
      const cleanedName = file.name
        .replace(/\.[^/.]+$/, '')
        .replace(/[_-]+/g, ' ')
        .trim()
        .slice(0, 80);
      if (cleanedName) setTitle(cleanedName);
    }
  };

  const uploadVideoBinary = async (file: File): Promise<string> => {
    const idToken = auth.currentUser ? await auth.currentUser.getIdToken() : '';
    if (!idToken) {
      throw new Error('ভিডিও আপলোড করতে অ্যাডমিন হিসেবে লগ ইন থাকা প্রয়োজন।');
    }

    return new Promise<string>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', '/api/upload-video', true);
      xhr.setRequestHeader('Authorization', `Bearer ${idToken}`);
      xhr.setRequestHeader('Content-Type', file.type || 'video/mp4');
      xhr.setRequestHeader(
        'X-Video-Filename',
        encodeURIComponent(file.name || 'tutorial.mp4')
      );

      xhr.upload.onprogress = (ev) => {
        if (ev.lengthComputable && ev.total > 0) {
          setUploadProgress(Math.round((ev.loaded / ev.total) * 100));
        }
      };

      xhr.onload = () => {
        try {
          const data = JSON.parse(xhr.responseText || '{}') as {
            ok?: boolean;
            url?: string;
            error?: string;
          };
          if (xhr.status >= 200 && xhr.status < 300 && data.ok && data.url) {
            setUploadProgress(100);
            setUploadSuccess(true);
            resolve(data.url);
            return;
          }
          reject(
            new Error(
              data.error ||
                'ভিডিও আপলোড করা যায়নি। লাইভ সাইটে ক্লাউড স্টোরেজ না থাকলে YouTube Shorts লিংক ব্যবহার করতে পারেন।'
            )
          );
        } catch {
          reject(
            new Error(
              'সার্ভার থেকে সঠিক উত্তর আসেনি। অনুগ্রহ করে আবার চেষ্টা করুন।'
            )
          );
        }
      };

      xhr.onerror = () => {
        reject(new Error('ইন্টারনেট সংযোগে সমস্যা হয়েছে। আবার চেষ্টা করুন।'));
      };

      xhr.send(file);
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const cleanTitle = title.trim().slice(0, 100);
    if (!cleanTitle) {
      setFormError('ভিডিওর একটি শিরোনাম লিখুন।');
      return;
    }

    let finalUrl = videoUrl.trim().slice(0, 400);

    if (sourceMode === 'gallery' && pickedFile && !finalUrl) {
      setUploading(true);
      setUploadProgress(2);
      try {
        finalUrl = await uploadVideoBinary(pickedFile);
        setVideoUrl(finalUrl);
      } catch (err) {
        setFormError(
          err instanceof Error ? err.message : 'ভিডিও আপলোড করা যায়নি।'
        );
        setUploading(false);
        return;
      }
      setUploading(false);
    }

    if (!parseTutorialVideoUrl(finalUrl)) {
      setFormError(
        sourceMode === 'gallery'
          ? 'প্রথমে গ্যালারি থেকে একটি ভিডিও বাছুন।'
          : 'সঠিক YouTube, Shorts, Facebook অথবা সরাসরি .mp4 লিংক দিন।'
      );
      return;
    }

    const id =
      editingId || `vid_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    await onSaveVideo({
      id,
      title: cleanTitle,
      description: description.trim().slice(0, 300),
      videoUrl: finalUrl,
      duration: duration.trim().slice(0, 20) || undefined,
      sortOrder: Math.min(10000, Math.max(0, Math.round(Number(sortOrder) || 10))),
    });
    resetForm();
  };

  const busy = isProcessing || uploading;

  return (
    <div className="space-y-5">
      <form
        onSubmit={handleSubmit}
        className="bg-white border border-[#D9E8F7] rounded-2xl p-5 shadow-xs space-y-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-[#EEF6FE]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#1472D6] text-white flex items-center justify-center shrink-0">
              <Video className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-[#0B2A4A]">
                {editingId ? 'টিউটোরিয়াল ভিডিও এডিট করুন' : 'নতুন টিউটোরিয়াল ভিডিও যোগ করুন'}
              </h2>
              <p className="text-xs text-[#526A84]">
                সরাসরি ফোনের গ্যালারি থেকে ভিডিও আপলোড করুন অথবা লিংক যুক্ত করুন
              </p>
            </div>
          </div>

          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="min-h-[36px] px-3 rounded-lg bg-[#F5FAFF] border border-[#D9E8F7] text-xs font-bold text-[#526A84] cursor-pointer"
            >
              বাতিল
            </button>
          )}
        </div>

        {/* Clean Mode Switcher: Gallery Upload vs Link */}
        <div className="inline-flex p-1 rounded-xl bg-[#F2F7FC] border border-[#E0ECFA] gap-1">
          <button
            type="button"
            onClick={() => {
              setSourceMode('gallery');
              setFormError(null);
            }}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              sourceMode === 'gallery'
                ? 'bg-white text-[#1472D6] shadow-2xs'
                : 'text-[#526A84] hover:text-[#0B2A4A]'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            গ্যালারি থেকে আপলোড
          </button>
          <button
            type="button"
            onClick={() => {
              setSourceMode('link');
              setFormError(null);
            }}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              sourceMode === 'link'
                ? 'bg-white text-[#1472D6] shadow-2xs'
                : 'text-[#526A84] hover:text-[#0B2A4A]'
            }`}
          >
            <Link2 className="w-3.5 h-3.5" />
            লিংক দিন
          </button>
        </div>

        {/* Gallery Video Picker */}
        {sourceMode === 'gallery' ? (
          <div className="space-y-3">
            <input
              ref={fileInputRef}
              type="file"
              accept="video/mp4,video/webm,video/quicktime,video/*"
              onChange={(e) => handleGalleryFileSelected(e.target.files)}
              className="hidden"
            />

            {!pickedFile ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => fileInputRef.current?.click()}
                className="w-full rounded-2xl border-2 border-dashed border-[#BFD8F5] hover:border-[#1472D6] bg-[#F6FAFF] hover:bg-[#EEF6FE] p-6 sm:p-8 flex flex-col items-center justify-center text-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
              >
                <div className="w-12 h-12 rounded-2xl bg-white border border-[#DCEAF8] text-[#1472D6] flex items-center justify-center shadow-2xs">
                  <Upload className="w-5 h-5" />
                </div>
                <p className="text-sm font-extrabold text-[#0B2A4A]">
                  ফোনের গ্যালারি থেকে ভিডিও বাছুন
                </p>
                <p className="text-xs text-[#526A84]">
                  MP4, MOV, WebM ফরম্যাট · সর্বোচ্চ ২৫ MB
                </p>
              </button>
            ) : (
              <div className="rounded-2xl border border-[#DCEAF8] bg-[#F8FBFF] p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-bold text-[#0B2A4A] truncate">
                      {pickedFile.name}
                    </p>
                    <p className="text-[11px] text-[#526A84] font-mono-num">
                      {(pickedFile.size / (1024 * 1024)).toFixed(1)} MB
                      {duration ? ` · ${duration}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={clearPickedFile}
                    aria-label="Remove video"
                    className="w-8 h-8 rounded-lg bg-white border border-[#DCEAF8] text-[#526A84] hover:text-red-600 flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {localPreviewUrl && (
                  <div className="aspect-video max-w-md rounded-xl overflow-hidden bg-black border border-[#DCEAF8]">
                    <video
                      src={localPreviewUrl}
                      controls
                      playsInline
                      preload="metadata"
                      onLoadedMetadata={(e) => {
                        const dur = formatDurationSeconds(e.currentTarget.duration);
                        if (dur) setDuration(dur);
                      }}
                      className="w-full h-full object-contain"
                    />
                  </div>
                )}

                {uploading && (
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-[11px] font-bold text-[#1472D6]">
                      <span>আপলোড হচ্ছে...</span>
                      <span className="font-mono-num">{uploadProgress}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-[#DCEAF8] overflow-hidden">
                      <div
                        className="h-full bg-[#1472D6] transition-all duration-200 rounded-full"
                        style={{ width: `${uploadProgress}%` }}
                      />
                    </div>
                  </div>
                )}

                {uploadSuccess && (
                  <p className="text-xs font-bold text-[#0F8A4D] inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    ভিডিও আপলোড সম্পন্ন হয়েছে!
                  </p>
                )}
              </div>
            )}
          </div>
        ) : (
          <div>
            <label className="block text-xs font-bold text-[#0B2A4A] mb-1.5">
              ভিডিও লিংক (YouTube / Facebook / MP4) *
            </label>
            <input
              type="url"
              maxLength={400}
              value={videoUrl}
              onChange={(e) => {
                setVideoUrl(e.target.value);
                setFormError(null);
              }}
              placeholder="https://youtu.be/... বা https://www.youtube.com/watch?v=..."
              className="w-full min-h-[42px] px-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-xs sm:text-sm font-semibold text-[#0B2A4A]"
            />
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-[#0B2A4A] mb-1.5">
              ভিডিও শিরোনাম *
            </label>
            <input
              type="text"
              required
              maxLength={100}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="যেমন: কীভাবে বিকাশ দিয়ে অ্যাড মানি করবেন"
              className="w-full min-h-[42px] px-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-sm font-semibold text-[#0B2A4A]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#0B2A4A] mb-1.5">
                সময় (অটো/ঐচ্ছিক)
              </label>
              <input
                type="text"
                maxLength={20}
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                placeholder="যেমন: 2:15"
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-xs sm:text-sm font-mono-num font-semibold text-[#0B2A4A]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0B2A4A] mb-1.5">
                ক্রম (Order)
              </label>
              <input
                type="number"
                min={0}
                max={10000}
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-xs sm:text-sm font-mono-num font-semibold text-[#0B2A4A]"
              />
            </div>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-[#0B2A4A] mb-1.5">
              সংক্ষিপ্ত বিবরণ
            </label>
            <input
              type="text"
              maxLength={300}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="১ মিনিটেই শিখে নিন কীভাবে অর্ডার করবেন..."
              className="w-full min-h-[42px] px-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-xs sm:text-sm font-semibold text-[#0B2A4A]"
            />
          </div>
        </div>

        {/* Live Video Preview for Link Mode */}
        {sourceMode === 'link' && videoUrl.trim().length > 0 && (
          <div className="space-y-1.5">
            <span className="block text-[11px] font-bold text-[#526A84]">
              লাইভ ভিডিও প্রিভিউ:
            </span>
            {parsedPreview ? (
              <div className="aspect-video max-w-md rounded-xl overflow-hidden border border-[#D9E8F7] bg-black">
                {parsedPreview.kind === 'direct' ? (
                  <video
                    src={parsedPreview.srcUrl}
                    controls
                    playsInline
                    preload="metadata"
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <iframe
                    src={parsedPreview.embedUrl}
                    title="Tutorial video preview"
                    className="w-full h-full"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                  />
                )}
              </div>
            ) : (
              <p className="text-xs font-semibold text-red-600">
                এই লিংকটি ভিডিও হিসেবে চেনা যায়নি — সঠিক YouTube, Shorts, Facebook বা .mp4 লিংক দিন।
              </p>
            )}
          </div>
        )}

        {formError && (
          <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs font-semibold text-red-700">
            {formError}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={busy}
            className="min-h-[44px] px-6 rounded-xl bg-[#1472D6] hover:bg-[#0E5CB5] disabled:opacity-60 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            {busy ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : sourceMode === 'gallery' && pickedFile && !videoUrl ? (
              <Upload className="w-4 h-4" />
            ) : (
              <Plus className="w-4 h-4" />
            )}
            {uploading
              ? `আপলোড হচ্ছে ${uploadProgress}%...`
              : editingId
                ? 'ভিডিও আপডেট করুন'
                : sourceMode === 'gallery' && pickedFile && !videoUrl
                  ? 'আপলোড ও সেভ করুন'
                  : 'ভিডিও যোগ করুন'}
          </button>
        </div>
      </form>

      {/* Saved Tutorial Videos List */}
      <div className="bg-white border border-[#D9E8F7] rounded-2xl shadow-xs overflow-hidden">
        <div className="px-4 py-3.5 border-b border-[#EEF6FE] flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[#0B2A4A]">
            যুক্ত করা টিউটোরিয়াল ভিডিও ({videos.length})
          </h3>
          <span className="text-xs text-[#526A84]">
            Tutorial পেজে সরাসরি প্লে হবে
          </span>
        </div>

        {videos.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#526A84]">
            এখনো কোনো ভিডিও যোগ করা হয়নি। উপরের ফর্ম থেকে গ্যালারি ভিডিও আপলোড করুন।
          </div>
        ) : (
          <div className="divide-y divide-[#EEF6FE]">
            {videos.map((v) => {
              const parsed = parseTutorialVideoUrl(v.videoUrl);
              return (
                <div
                  key={v.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-24 h-14 rounded-xl bg-[#0B2A4A] overflow-hidden shrink-0 flex items-center justify-center relative">
                      {parsed?.kind === 'youtube' ? (
                        <img
                          src={parsed.thumbUrl}
                          alt={v.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Video className="w-6 h-6 text-[#8CC0F2]" />
                      )}
                      <span className="absolute inset-0 bg-black/25 flex items-center justify-center">
                        <Play className="w-4 h-4 text-white fill-white" />
                      </span>
                    </div>

                    <div className="min-w-0 space-y-0.5">
                      <p className="text-sm font-bold text-[#0B2A4A] truncate">{v.title}</p>
                      {v.description && (
                        <p className="text-xs text-[#526A84] line-clamp-1">
                          {v.description}
                        </p>
                      )}
                      <p className="text-[11px] text-[#7E93A9] font-mono-num truncate">
                        Order: {v.sortOrder}
                        {v.duration ? ` · ${v.duration}` : ''} ·{' '}
                        {parsed?.kind === 'direct'
                          ? 'GALLERY/MP4'
                          : parsed?.kind.toUpperCase() || 'LINK'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleEdit(v)}
                      aria-label={`Edit ${v.title}`}
                      className="min-w-[36px] min-h-[36px] rounded-lg border border-[#D9E8F7] text-[#1472D6] hover:bg-[#EEF6FE] flex items-center justify-center cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setConfirmDelete(v)}
                      aria-label={`Delete ${v.title}`}
                      className="min-w-[36px] min-h-[36px] rounded-lg border border-red-200 text-red-600 hover:bg-red-50 flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {confirmDelete && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0B2A4A]/55 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full sm:max-w-md bg-white border border-[#D9E8F7] rounded-t-3xl sm:rounded-2xl p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-extrabold text-[#0B2A4A]">
                ভিডিওটি মুছে ফেলবেন?
              </h3>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setConfirmDelete(null)}
                className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-[#526A84] hover:bg-[#EEF6FE] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs sm:text-sm text-[#526A84]">
              "{confirmDelete.title}" টিউটোরিয়াল পেজ থেকে স্থায়ীভাবে মুছে যাবে।
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="min-h-[42px] rounded-xl border border-[#D9E8F7] text-xs font-bold text-[#526A84] cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  const id = confirmDelete.id;
                  setConfirmDelete(null);
                  await onDeleteVideo(id);
                }}
                className="min-h-[42px] rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                মুছে ফেলুন
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
