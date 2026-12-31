import React, { useEffect, useState } from 'react';
import { Music2, Pause, Play, Upload, X } from 'lucide-react';
import { FREE_MUSIC_TRACKS, musicEngine } from '../lib/musicLibrary';
import { safeUrl } from '../lib/utils';

export interface MusicSelection {
  musicTrackId: string;
  musicTitle: string;
  musicArtist: string;
  musicUrl: string;
}

interface MusicPickerProps {
  value: MusicSelection;
  onChange: (next: MusicSelection) => void;
}

export const EMPTY_MUSIC_SELECTION: MusicSelection = {
  musicTrackId: '',
  musicTitle: '',
  musicArtist: '',
  musicUrl: '',
};

export const MusicPicker: React.FC<MusicPickerProps> = ({ value, onChange }) => {
  const [previewKey, setPreviewKey] = useState<string | null>(null);
  const [mode, setMode] = useState<'free' | 'custom'>(value.musicUrl ? 'custom' : 'free');
  const [audioErr, setAudioErr] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      musicEngine.stop();
    };
  }, []);

  const handleTogglePreview = async (trackId: string, customUrl?: string) => {
    setAudioErr(null);
    if (previewKey === trackId) {
      musicEngine.stop();
      setPreviewKey(null);
      return;
    }

    if (customUrl) {
      const clean = safeUrl(customUrl);
      if (!clean) {
        setAudioErr('Enter a valid https:// or public audio URL to preview.');
        return;
      }
      const ok = await musicEngine.playAudioUrl(clean, trackId, 0.45);
      if (!ok) {
        setAudioErr('Could not play that audio link in the browser. Check the URL format (MP3/M4A/WAV/OGG).');
        setPreviewKey(null);
        return;
      }
      setPreviewKey(trackId);
      return;
    }

    const found = FREE_MUSIC_TRACKS.find((t) => t.id === trackId);
    if (!found) return;
    const ok = musicEngine.playSynthTrack(found, 0.16);
    setPreviewKey(ok ? trackId : null);
  };

  const hasSelection = Boolean(value.musicTrackId || value.musicUrl);

  return (
    <div className="space-y-3 rounded-2xl border border-[#E5E7EB] bg-[#FAF9F6] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Music2 className="w-4 h-4 text-[#8B5CF6]" />
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#111827]">
            Background Music (Optional Free Audio)
          </p>
        </div>

        {hasSelection && (
          <button
            type="button"
            onClick={() => {
              musicEngine.stop();
              setPreviewKey(null);
              onChange(EMPTY_MUSIC_SELECTION);
            }}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-600 hover:underline"
          >
            <X className="w-3 h-3" /> Remove Music
          </button>
        )}
      </div>

      {/* Mode Switch */}
      <div className="grid grid-cols-2 gap-1.5 bg-white border border-[#E5E7EB] rounded-xl p-1">
        <button
          type="button"
          onClick={() => setMode('free')}
          className={`py-1.5 rounded-lg text-[11px] font-semibold transition-colors ${
            mode === 'free' ? 'bg-[#111827] text-white' : 'text-[#6B7280] hover:text-[#111827]'
          }`}
        >
          Free Music Library ({FREE_MUSIC_TRACKS.length})
        </button>
        <button
          type="button"
          onClick={() => setMode('custom')}
          className={`inline-flex items-center justify-center gap-1 py-1.5 rounded-lg text-[11px] font-semibold transition-colors ${
            mode === 'custom' ? 'bg-[#111827] text-white' : 'text-[#6B7280] hover:text-[#111827]'
          }`}
        >
          <Upload className="w-3 h-3" /> Custom Audio URL
        </button>
      </div>

      {mode === 'free' ? (
        <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
          {FREE_MUSIC_TRACKS.map((track) => {
            const selected = value.musicTrackId === track.id && !value.musicUrl;
            const playing = previewKey === track.id;
            return (
              <div
                key={track.id}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-xl border transition-colors ${
                  selected
                    ? 'bg-white border-[#8B5CF6] shadow-sm'
                    : 'bg-white/80 border-[#E5E7EB] hover:border-[#C4B5FD]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => void handleTogglePreview(track.id)}
                  aria-label={playing ? `Stop preview of ${track.title}` : `Preview ${track.title}`}
                  className="w-8 h-8 rounded-full flex items-center justify-center text-white shrink-0 transition-transform active:scale-95"
                  style={{ backgroundColor: track.accentColor }}
                >
                  {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5 fill-white" />}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onChange({
                      musicTrackId: track.id,
                      musicTitle: track.title,
                      musicArtist: track.artist,
                      musicUrl: '',
                    })
                  }
                  className="flex-1 min-w-0 text-left"
                >
                  <p className="text-xs font-semibold text-[#111827] truncate">{track.title}</p>
                  <p className="text-[10.5px] text-[#6B7280] truncate">
                    {track.mood} · {track.durationLabel}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onChange(
                      selected
                        ? EMPTY_MUSIC_SELECTION
                        : {
                            musicTrackId: track.id,
                            musicTitle: track.title,
                            musicArtist: track.artist,
                            musicUrl: '',
                          }
                    )
                  }
                  className={`px-2.5 py-1 rounded-full text-[10.5px] font-semibold shrink-0 ${
                    selected
                      ? 'ig-gradient text-white'
                      : 'bg-[#F1F2F4] text-[#374151] hover:bg-[#E5E7EB]'
                  }`}
                >
                  {selected ? 'Selected' : 'Use'}
                </button>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="space-y-2.5 bg-white border border-[#E5E7EB] rounded-xl p-3">
          <div>
            <label className="block text-[10.5px] font-semibold text-[#6B7280] mb-1">
              Free Audio Track URL (MP3, M4A, WAV, or OGG)
            </label>
            <div className="flex gap-2">
              <input
                type="url"
                value={value.musicUrl}
                onChange={(e) =>
                  onChange({
                    musicTrackId: '',
                    musicTitle: value.musicTitle || 'Custom Audio',
                    musicArtist: value.musicArtist || 'External Free Track',
                    musicUrl: e.target.value,
                  })
                }
                placeholder="https://example.com/free-music.mp3"
                className="flex-1 px-3 py-2 border border-[#E5E7EB] rounded-lg text-xs text-[#111827] min-w-0"
              />
              <button
                type="button"
                onClick={() => void handleTogglePreview('custom-preview', value.musicUrl)}
                className="px-3 py-2 rounded-lg bg-[#111827] text-white text-xs font-semibold shrink-0 inline-flex items-center gap-1"
              >
                {previewKey === 'custom-preview' ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                Test
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <label className="block text-[10.5px] font-semibold text-[#6B7280] mb-1">
                Track Title
              </label>
              <input
                type="text"
                maxLength={120}
                value={value.musicTitle}
                onChange={(e) => onChange({ ...value, musicTitle: e.target.value })}
                placeholder="e.g. Morning Hope"
                className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-xs text-[#111827]"
              />
            </div>
            <div>
              <label className="block text-[10.5px] font-semibold text-[#6B7280] mb-1">
                Artist / Source
              </label>
              <input
                type="text"
                maxLength={120}
                value={value.musicArtist}
                onChange={(e) => onChange({ ...value, musicArtist: e.target.value })}
                placeholder="e.g. Free Music Archive"
                className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-xs text-[#111827]"
              />
            </div>
          </div>
          {audioErr && <p className="text-[11px] text-red-600">{audioErr}</p>}
        </div>
      )}

      {hasSelection && (
        <p className="text-[11px] text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5 font-medium">
          Attached music: <strong>{value.musicTitle || 'Custom Track'}</strong>
          {value.musicArtist ? ` — ${value.musicArtist}` : ''}
        </p>
      )}
    </div>
  );
};
