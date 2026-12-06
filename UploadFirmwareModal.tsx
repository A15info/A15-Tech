import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X, FileCode2 } from 'lucide-react';
import type { FileKind, FirmwareRecord } from '../types';

interface UploadFirmwareModalProps {
  open: boolean;
  defaultKind: FileKind;
  onClose: () => void;
  onUploaded: (created: FirmwareRecord) => void;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

export function UploadFirmwareModal({
  open,
  defaultKind,
  onClose,
  onUploaded,
}: UploadFirmwareModalProps) {
  const [kind, setKind] = useState<FileKind>(defaultKind);
  const [name, setName] = useState('');
  const [version, setVersion] = useState('1.0.0');
  const [notes, setNotes] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setKind(defaultKind);
      setError(null);
    }
  }, [open, defaultKind]);

  const handleFilePick = (picked: File | null) => {
    setError(null);
    if (!picked) {
      setFile(null);
      return;
    }
    if (picked.size === 0 || picked.size > 10 * 1024 * 1024) {
      setError('File must be between 1 byte and 10 MB.');
      return;
    }
    setFile(picked);
    if (!name) {
      const base = picked.name.replace(/\.(bin|uf2|hex)$/i, '').replace(/[-_]+/g, ' ');
      setName(base);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!file) {
      setError('Select a .bin, .uf2, or .hex file.');
      return;
    }
    if (!name.trim() || !version.trim()) {
      setError('Name and version are required.');
      return;
    }

    setSubmitting(true);
    try {
      const buf = await file.arrayBuffer();
      const fileBase64 = arrayBufferToBase64(buf);

      const response = await fetch('/api/firmware', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind,
          name: name.trim(),
          version: version.trim(),
          fileName: file.name,
          fileBase64,
          author: 'User',
          notes:
            notes.trim() ||
            (kind === 'database'
              ? 'Custom compressed IR database.'
              : 'Custom A15 firmware build.'),
          baudRate: 460800,
          flashAddress: kind === 'database' ? '0x00100000' : '0x00010000',
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Upload failed.');
      }

      onUploaded(data as FirmwareRecord);
      setName('');
      setVersion('1.0.0');
      setNotes('');
      setFile(null);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to upload file.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="upload-modal-title"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-lg border border-white/15 bg-[#0E0E11] p-4 sm:p-6"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3.5 sm:pb-4">
              <h3
                id="upload-modal-title"
                className="font-display text-lg font-semibold text-white"
              >
                {kind === 'database' ? 'Upload IR Database' : 'Upload Firmware'}
              </h3>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="flex h-10 w-10 items-center justify-center rounded-md text-zinc-400 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 sm:mt-5 space-y-4">
              <div className="grid grid-cols-2 gap-1 rounded-md border border-white/10 bg-[#141418] p-1">
                <button
                  type="button"
                  onClick={() => setKind('database')}
                  className={`min-h-[38px] rounded py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    kind === 'database'
                      ? 'bg-white text-[#08080A]'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  IR Database
                </button>
                <button
                  type="button"
                  onClick={() => setKind('firmware')}
                  className={`min-h-[38px] rounded py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    kind === 'firmware'
                      ? 'bg-white text-[#08080A]'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Firmware
                </button>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300">
                  File (.bin, .uf2, .hex)
                </label>
                <label className="mt-2 flex min-h-[52px] cursor-pointer items-center justify-between rounded-md border border-dashed border-white/20 bg-[#141418] px-3.5 py-3 text-sm transition-colors hover:border-white/40 sm:px-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <FileCode2 className="h-4 w-4 shrink-0 text-zinc-400" />
                    <span className="truncate text-zinc-200">
                      {file ? file.name : 'Choose binary file'}
                    </span>
                  </div>
                  <span className="font-mono text-xs text-zinc-400 tabular-nums shrink-0 ml-3">
                    {file ? `${(file.size / 1024).toFixed(2)} KiB` : 'Max 10 MB'}
                  </span>
                  <input
                    type="file"
                    accept=".bin,.uf2,.hex"
                    className="sr-only"
                    onChange={(e) => handleFilePick(e.target.files?.[0] ?? null)}
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label htmlFor="fw-name" className="block text-xs font-medium text-zinc-300">
                    Name
                  </label>
                  <input
                    id="fw-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={kind === 'database' ? 'Audio Protocols' : 'A15 Custom Build'}
                    className="mt-1.5 h-11 sm:h-10 w-full rounded-md border border-white/15 bg-[#141418] px-3 text-base sm:text-sm text-white placeholder:text-zinc-500 focus:border-white/50 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="fw-version"
                    className="block text-xs font-medium text-zinc-300"
                  >
                    Version
                  </label>
                  <input
                    id="fw-version"
                    type="text"
                    required
                    value={version}
                    onChange={(e) => setVersion(e.target.value)}
                    placeholder="1.0.0"
                    className="mt-1.5 h-11 sm:h-10 w-full rounded-md border border-white/15 bg-[#141418] px-3 font-mono text-base sm:text-sm text-white placeholder:text-zinc-500 focus:border-white/50 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="fw-notes" className="block text-xs font-medium text-zinc-300">
                  Description
                </label>
                <textarea
                  id="fw-notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Describe what signals or features this file includes."
                  className="mt-1.5 w-full rounded-md border border-white/15 bg-[#141418] p-3 text-base sm:text-sm text-white placeholder:text-zinc-500 focus:border-white/50 focus:outline-none"
                />
              </div>

              {error && (
                <p className="rounded border border-white/20 bg-white/5 px-3 py-2 text-xs text-white">
                  {error}
                </p>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex h-11 sm:h-10 items-center rounded-md border border-white/15 px-4 text-xs font-medium text-zinc-300 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex h-11 sm:h-10 items-center rounded-md bg-white px-5 text-xs font-semibold text-[#08080A] hover:bg-zinc-200 disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? 'Uploading...' : 'Save'}
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
