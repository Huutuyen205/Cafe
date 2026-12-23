'use client';

import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import { useModalFocus } from '@/components/pos/use-modal-focus';
import {
  ALLOWED_IMAGE_ACCEPT,
  buildCurrentImageHeader,
  formatFileSize,
  mapCatalogError,
  normalizeImageMimeType,
  validateImageDimensions,
  validateSelectedImageFile,
  type AllowedImageMimeType,
  type ApiErrorBody,
  type FlattenedItem,
  type ItemImageResponseDto,
} from './catalog-utils';
import { ProductImage } from './product-image';

const IMAGE_REQUEST_TIMEOUT_MS = 40_000;

export function ItemImageModal({
  item,
  onClose,
  onUnauthorized,
  onReloadItem,
  onUpdated,
}: {
  item: FlattenedItem;
  onClose: () => void;
  onUnauthorized: () => void;
  onReloadItem: (id: string) => Promise<FlattenedItem | null>;
  onUpdated: (message: string) => Promise<void>;
}) {
  const [baseItem, setBaseItem] = useState<FlattenedItem>(item);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedMime, setSelectedMime] = useState<AllowedImageMimeType | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewDimensions, setPreviewDimensions] = useState<{
    width: number;
    height: number;
  } | null>(null);
  const [checkingFile, setCheckingFile] = useState(false);
  const [confirmingRemove, setConfirmingRemove] = useState(false);

  const [busy, setBusy] = useState(false);
  const [reloading, setReloading] = useState(false);
  const [imageConflict, setImageConflict] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoNotice, setInfoNotice] = useState<string | null>(null);

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const busyRef = useRef(false);
  const reloadingRef = useRef(false);
  const selectionSeqRef = useRef(0);
  const previewUrlRef = useRef<string | null>(null);
  const requestAbortRef = useRef<AbortController | null>(null);

  useModalFocus(dialogRef);

  const revokePreviewUrl = useCallback(() => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      selectionSeqRef.current += 1;
      requestAbortRef.current?.abort();
      revokePreviewUrl();
    };
  }, [revokePreviewUrl]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy && !reloading) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [busy, reloading, onClose]);

  const clearSelection = useCallback(() => {
    selectionSeqRef.current += 1;
    revokePreviewUrl();
    setSelectedFile(null);
    setSelectedMime(null);
    setPreviewUrl(null);
    setPreviewDimensions(null);
    setCheckingFile(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, [revokePreviewUrl]);

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    // Allow re-selecting the exact same file path later if needed.
    event.target.value = '';
    if (!file) return;

    setError(null);
    setInfoNotice(null);
    setConfirmingRemove(false);

    const basicError = validateSelectedImageFile(file);
    const mime = normalizeImageMimeType(file.type);
    if (basicError || !mime) {
      clearSelection();
      setError(basicError ?? 'Chỉ hỗ trợ ảnh định dạng JPEG, PNG hoặc WebP tĩnh.');
      return;
    }

    const seq = ++selectionSeqRef.current;
    revokePreviewUrl();
    const objectUrl = URL.createObjectURL(file);
    previewUrlRef.current = objectUrl;

    setSelectedFile(file);
    setSelectedMime(mime);
    setPreviewUrl(objectUrl);
    setPreviewDimensions(null);
    setCheckingFile(true);

    const probe = new window.Image();
    probe.onload = () => {
      if (seq !== selectionSeqRef.current) return;
      const dimError = validateImageDimensions(probe.naturalWidth, probe.naturalHeight);
      setCheckingFile(false);
      if (dimError) {
        clearSelection();
        setError(dimError);
        return;
      }
      setPreviewDimensions({ width: probe.naturalWidth, height: probe.naturalHeight });
    };
    probe.onerror = () => {
      if (seq !== selectionSeqRef.current) return;
      clearSelection();
      setError('Không đọc được tệp ảnh. Vui lòng chọn ảnh JPEG, PNG hoặc WebP hợp lệ.');
    };
    probe.src = objectUrl;
  };

  const handleReloadLatest = async () => {
    if (reloadingRef.current || busyRef.current) return;
    reloadingRef.current = true;
    setReloading(true);
    setInfoNotice(null);
    try {
      const fresh = await onReloadItem(baseItem.id);
      if (!fresh) {
        setNotFound(true);
        setImageConflict(false);
        setError('Không tìm thấy món này trong thực đơn nữa. Vui lòng đóng hộp thoại.');
        return;
      }
      setBaseItem(fresh);
      setImageConflict(false);
      setNotFound(false);
      setConfirmingRemove(false);
      setError(null);
      setInfoNotice('Đã tải trạng thái ảnh mới nhất của món. Vui lòng kiểm tra rồi tiếp tục.');
    } catch {
      setError('Lỗi kết nối khi tải bản mới nhất. Vui lòng thử lại.');
    } finally {
      reloadingRef.current = false;
      setReloading(false);
    }
  };

  const handleConfirmUpload = async () => {
    if (
      !selectedFile ||
      !selectedMime ||
      checkingFile ||
      imageConflict ||
      notFound ||
      busyRef.current ||
      reloadingRef.current
    ) {
      return;
    }

    busyRef.current = true;
    setBusy(true);
    setError(null);
    setInfoNotice(null);

    const hadImage = Boolean(baseItem.imageUrl);
    const controller = new AbortController();
    requestAbortRef.current = controller;
    let timedOut = false;
    const timeoutId = window.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, IMAGE_REQUEST_TIMEOUT_MS);

    try {
      const res = await fetch(
        `/api/v1/catalog/items/${encodeURIComponent(baseItem.id)}/image`,
        {
          method: 'PUT',
          credentials: 'include',
          signal: controller.signal,
          headers: {
            'Content-Type': selectedMime,
            'X-Current-Image': buildCurrentImageHeader(baseItem.imageUrl),
          },
          body: selectedFile,
        },
      );
      const body = (await res.json().catch(() => null)) as
        | (ItemImageResponseDto & ApiErrorBody)
        | null;

      if (!res.ok) {
        if (res.status === 401) {
          onUnauthorized();
          return;
        }
        const mapped = mapCatalogError(res.status, body, 'Không tải được ảnh lên máy chủ.');
        if (res.status === 409 || mapped.code === 'IMAGE_CHANGED') {
          setImageConflict(true);
        }
        if (res.status === 404 || mapped.code === 'NOT_FOUND') {
          setNotFound(true);
        }
        setError(mapped.message);
        return;
      }

      const cleanupNote = body?.cleanupPending
        ? ' Ảnh cũ chưa xóa khỏi kho ảnh, vui lòng kiểm tra kho ảnh.'
        : '';
      const successMsg = hadImage
        ? `Đã thay ảnh cho món "${baseItem.name}".${cleanupNote}`
        : `Đã tải ảnh lên cho món "${baseItem.name}".${cleanupNote}`;
      await onUpdated(successMsg);
    } catch {
      if (controller.signal.aborted && !timedOut) return;
      setImageConflict(true);
      setError(
        timedOut
          ? 'Quá thời gian chờ phản hồi máy chủ (40 giây). Ảnh có thể đã được cập nhật hoặc chưa — vui lòng tải lại thực đơn để kiểm tra trước khi thao tác lại.'
          : 'Mất kết nối hoặc chưa nhận được phản hồi từ máy chủ. Vui lòng tải lại thực đơn để kiểm tra trạng thái ảnh trước khi thao tác lại.',
      );
    } finally {
      window.clearTimeout(timeoutId);
      if (requestAbortRef.current === controller) {
        requestAbortRef.current = null;
      }
      busyRef.current = false;
      setBusy(false);
    }
  };

  const handleConfirmRemove = async () => {
    if (
      !baseItem.imageUrl ||
      imageConflict ||
      notFound ||
      busyRef.current ||
      reloadingRef.current
    ) {
      return;
    }

    busyRef.current = true;
    setBusy(true);
    setError(null);
    setInfoNotice(null);

    const controller = new AbortController();
    requestAbortRef.current = controller;
    let timedOut = false;
    const timeoutId = window.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, IMAGE_REQUEST_TIMEOUT_MS);

    try {
      const res = await fetch(
        `/api/v1/catalog/items/${encodeURIComponent(baseItem.id)}/image`,
        {
          method: 'DELETE',
          credentials: 'include',
          signal: controller.signal,
          headers: {
            'X-Current-Image': buildCurrentImageHeader(baseItem.imageUrl),
          },
        },
      );
      const body = (await res.json().catch(() => null)) as
        | (ItemImageResponseDto & ApiErrorBody)
        | null;

      if (!res.ok) {
        if (res.status === 401) {
          onUnauthorized();
          return;
        }
        const mapped = mapCatalogError(res.status, body, 'Không gỡ được ảnh của món.');
        if (res.status === 409 || mapped.code === 'IMAGE_CHANGED') {
          setImageConflict(true);
          setConfirmingRemove(false);
        }
        if (res.status === 404 || mapped.code === 'NOT_FOUND') {
          setNotFound(true);
          setConfirmingRemove(false);
        }
        setError(mapped.message);
        return;
      }

      const cleanupNote = body?.cleanupPending
        ? ' Ảnh cũ chưa xóa khỏi kho ảnh, vui lòng kiểm tra kho ảnh.'
        : '';
      await onUpdated(`Đã gỡ ảnh khỏi món "${baseItem.name}".${cleanupNote}`);
    } catch {
      if (controller.signal.aborted && !timedOut) return;
      setImageConflict(true);
      setConfirmingRemove(false);
      setError(
        timedOut
          ? 'Quá thời gian chờ phản hồi máy chủ (40 giây). Ảnh có thể đã được gỡ hoặc chưa — vui lòng tải lại thực đơn để kiểm tra trước khi thao tác lại.'
          : 'Mất kết nối hoặc chưa nhận được phản hồi từ máy chủ. Vui lòng tải lại thực đơn để kiểm tra trạng thái ảnh trước khi thao tác lại.',
      );
    } finally {
      window.clearTimeout(timeoutId);
      if (requestAbortRef.current === controller) {
        requestAbortRef.current = null;
      }
      busyRef.current = false;
      setBusy(false);
    }
  };

  const hasCurrentImage = Boolean(baseItem.imageUrl);
  const actionsDisabled = busy || reloading || imageConflict || notFound;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4"
      style={{ backgroundColor: 'var(--color-overlay)' }}
      role="dialog"
      aria-modal="true"
      aria-label={`Quản lý ảnh món ${baseItem.name}`}
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy && !reloading) {
          onClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        className="w-full sm:max-w-lg max-h-[90vh] flex flex-col rounded-t-2xl sm:rounded-2xl border overflow-hidden"
        style={{
          backgroundColor: 'var(--color-surface-card)',
          borderColor: 'var(--color-border-strong)',
          boxShadow: 'var(--shadow-modal)',
        }}
      >
        {/* Header */}
        <div
          className="px-5 py-4 border-b flex items-center justify-between gap-3 shrink-0"
          style={{ borderColor: 'var(--color-border-subtle)' }}
        >
          <div className="min-w-0">
            <h2 className="text-[18px] font-bold">Quản lý ảnh món</h2>
            <p
              className="text-[12px] truncate"
              style={{ color: 'var(--color-text-secondary)' }}
            >
              <span className="font-mono font-semibold">{baseItem.code}</span> · {baseItem.name}
            </p>
          </div>
          <button
            type="button"
            disabled={busy || reloading}
            onClick={onClose}
            aria-label="Đóng hộp thoại quản lý ảnh"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border text-[18px] font-bold cursor-pointer disabled:opacity-40 shrink-0"
            style={{ borderColor: 'var(--color-border-strong)' }}
          >
            ×
          </button>
        </div>

        {/* Scrollable body */}
        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          {error && (
            <div
              role="alert"
              className="rounded-xl border px-3.5 py-3 text-[13px] font-semibold space-y-2.5"
              style={{
                backgroundColor: 'var(--color-status-danger-subtle)',
                borderColor: 'var(--color-status-danger)',
                color: 'var(--color-status-danger-text)',
              }}
            >
              <p>{error}</p>
              {imageConflict && (
                <button
                  type="button"
                  disabled={reloading}
                  onClick={() => void handleReloadLatest()}
                  className="min-h-[44px] px-4 rounded-xl border text-[13px] font-bold cursor-pointer disabled:opacity-50"
                  style={{
                    backgroundColor: 'var(--color-surface-card)',
                    borderColor: 'var(--color-status-danger)',
                    color: 'var(--color-status-danger-text)',
                  }}
                >
                  {reloading ? 'Đang tải bản mới...' : 'Tải lại bản mới nhất'}
                </button>
              )}
              {notFound && (
                <button
                  type="button"
                  onClick={() => {
                    void onReloadItem(baseItem.id);
                    onClose();
                  }}
                  className="min-h-[44px] px-4 rounded-xl border text-[13px] font-bold cursor-pointer"
                  style={{
                    backgroundColor: 'var(--color-surface-card)',
                    borderColor: 'var(--color-status-danger)',
                    color: 'var(--color-status-danger-text)',
                  }}
                >
                  Đóng và làm mới thực đơn
                </button>
              )}
            </div>
          )}

          {infoNotice && (
            <div
              role="status"
              className="rounded-xl border px-3.5 py-2.5 text-[13px] font-semibold"
              style={{
                backgroundColor: 'var(--color-status-success-subtle)',
                borderColor: 'var(--color-status-success)',
                color: 'var(--color-status-success-text)',
              }}
            >
              {infoNotice}
            </div>
          )}

          {/* Hidden file input (accessible to keyboard & automation) */}
          <input
            ref={fileInputRef}
            id="admin-item-image-input"
            type="file"
            accept={ALLOWED_IMAGE_ACCEPT}
            disabled={actionsDisabled}
            onChange={handleFileChange}
            className="sr-only"
          />

          {/* Preview Area */}
          {selectedFile && previewUrl ? (
            <div className="space-y-3">
              {hasCurrentImage ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div
                    className="rounded-2xl border p-2.5 space-y-2"
                    style={{
                      backgroundColor: 'var(--color-bg-canvas)',
                      borderColor: 'var(--color-border-subtle)',
                    }}
                  >
                    <span
                      className="inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                      style={{
                        backgroundColor: 'var(--color-surface-subtle)',
                        color: 'var(--color-text-secondary)',
                      }}
                    >
                      Ảnh hiện tại
                    </span>
                    <ProductImage
                      src={baseItem.imageUrl}
                      alt={`Ảnh hiện tại của ${baseItem.name}`}
                      loading="eager"
                      className="w-full aspect-[4/3] rounded-xl border border-[var(--color-border-subtle)]"
                    />
                  </div>

                  <div
                    className="rounded-2xl border-2 p-2.5 space-y-2"
                    style={{
                      backgroundColor: 'var(--color-brand-accent-subtle)',
                      borderColor: 'var(--color-brand-accent)',
                    }}
                  >
                    <span
                      className="inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                      style={{
                        backgroundColor: 'var(--color-brand-primary)',
                        color: 'var(--color-brand-primary-fg)',
                      }}
                    >
                      Ảnh mới thay thế
                    </span>
                    <ProductImage
                      src={previewUrl}
                      alt={`Xem trước ảnh mới của ${baseItem.name}`}
                      loading="eager"
                      className="w-full aspect-[4/3] rounded-xl border border-[var(--color-border-subtle)]"
                    />
                  </div>
                </div>
              ) : (
                <div
                  className="rounded-2xl border-2 p-3 space-y-2"
                  style={{
                    backgroundColor: 'var(--color-brand-accent-subtle)',
                    borderColor: 'var(--color-brand-accent)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                      style={{
                        backgroundColor: 'var(--color-brand-primary)',
                        color: 'var(--color-brand-primary-fg)',
                      }}
                    >
                      Xem trước ảnh mới
                    </span>
                    <span
                      className="text-[12px] font-semibold tabular-nums"
                      style={{ color: 'var(--color-brand-accent-text)' }}
                    >
                      {formatFileSize(selectedFile.size)}
                    </span>
                  </div>
                  <ProductImage
                    src={previewUrl}
                    alt={`Xem trước ảnh mới của ${baseItem.name}`}
                    loading="eager"
                    className="w-full aspect-[4/3] rounded-xl border border-[var(--color-border-subtle)]"
                  />
                </div>
              )}

              <div
                className="rounded-xl border px-3.5 py-2.5 text-[12px] space-y-1"
                style={{
                  backgroundColor: 'var(--color-bg-canvas)',
                  borderColor: 'var(--color-border-subtle)',
                  color: 'var(--color-text-secondary)',
                }}
              >
                <p className="font-semibold truncate" style={{ color: 'var(--color-text-primary)' }}>
                  Tệp đã chọn: {selectedFile.name}
                </p>
                <p className="tabular-nums">
                  Dung lượng: {formatFileSize(selectedFile.size)}
                  {checkingFile
                    ? ' · Đang kiểm tra độ phân giải...'
                    : previewDimensions
                      ? ` · ${previewDimensions.width} × ${previewDimensions.height} px`
                      : ''}
                </p>
              </div>

              {/* Explicit upload / replace confirmation box */}
              <div
                className="rounded-2xl border p-3.5 space-y-3"
                style={{
                  backgroundColor: 'var(--color-surface-subtle)',
                  borderColor: 'var(--color-border-strong)',
                }}
              >
                <p className="text-[13px] font-semibold leading-snug">
                  {hasCurrentImage
                    ? `Xác nhận thay ảnh hiện tại của món "${baseItem.name}" bằng ảnh mới này?`
                    : `Xác nhận tải ảnh mới lên cho món "${baseItem.name}"?`}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={actionsDisabled || checkingFile}
                    onClick={() => void handleConfirmUpload()}
                    className="min-h-[44px] px-4 rounded-xl text-[13px] font-bold cursor-pointer disabled:opacity-50"
                    style={{
                      backgroundColor: 'var(--color-brand-primary)',
                      color: 'var(--color-brand-primary-fg)',
                    }}
                  >
                    {busy
                      ? 'Đang tải ảnh lên...'
                      : hasCurrentImage
                        ? 'Xác nhận thay ảnh'
                        : 'Xác nhận tải ảnh lên'}
                  </button>
                  <button
                    type="button"
                    disabled={actionsDisabled}
                    onClick={() => fileInputRef.current?.click()}
                    className="min-h-[44px] px-3.5 rounded-xl border text-[13px] font-semibold cursor-pointer disabled:opacity-50"
                    style={{
                      backgroundColor: 'var(--color-surface-card)',
                      borderColor: 'var(--color-border-strong)',
                    }}
                  >
                    Chọn ảnh khác
                  </button>
                  <button
                    type="button"
                    disabled={busy || reloading}
                    onClick={clearSelection}
                    className="min-h-[44px] px-3.5 rounded-xl border text-[13px] font-semibold cursor-pointer disabled:opacity-50"
                    style={{
                      backgroundColor: 'var(--color-surface-card)',
                      borderColor: 'var(--color-border-subtle)',
                      color: 'var(--color-text-secondary)',
                    }}
                  >
                    Hủy chọn
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div
                className="rounded-2xl border p-3 space-y-2.5"
                style={{
                  backgroundColor: 'var(--color-bg-canvas)',
                  borderColor: 'var(--color-border-subtle)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                    style={
                      hasCurrentImage
                        ? {
                            backgroundColor: 'var(--color-status-success-subtle)',
                            color: 'var(--color-status-success-text)',
                          }
                        : {
                            backgroundColor: 'var(--color-surface-subtle)',
                            color: 'var(--color-text-secondary)',
                          }
                    }
                  >
                    {hasCurrentImage ? 'Ảnh hiện tại' : 'Chưa có ảnh · Hình mặc định'}
                  </span>
                </div>
                <ProductImage
                  src={baseItem.imageUrl}
                  alt={baseItem.name}
                  loading="eager"
                  className="w-full aspect-[4/3] rounded-xl border border-[var(--color-border-subtle)]"
                />
              </div>

              {/* Remove confirmation panel */}
              {confirmingRemove && hasCurrentImage ? (
                <div
                  className="rounded-2xl border p-3.5 space-y-3"
                  style={{
                    backgroundColor: 'var(--color-status-danger-subtle)',
                    borderColor: 'var(--color-status-danger)',
                  }}
                >
                  <p
                    className="text-[13px] font-semibold leading-snug"
                    style={{ color: 'var(--color-status-danger-text)' }}
                  >
                    Xác nhận gỡ ảnh khỏi món &ldquo;{baseItem.name}&rdquo;? Sau khi gỡ, thực đơn
                    khách và màn hình POS sẽ hiển thị hình mặc định.
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={actionsDisabled}
                      onClick={() => void handleConfirmRemove()}
                      className="min-h-[44px] px-4 rounded-xl text-[13px] font-bold cursor-pointer disabled:opacity-50"
                      style={{
                        backgroundColor: 'var(--color-status-danger)',
                        color: 'var(--color-brand-primary-fg)',
                      }}
                    >
                      {busy ? 'Đang gỡ ảnh...' : 'Xác nhận gỡ ảnh'}
                    </button>
                    <button
                      type="button"
                      disabled={busy || reloading}
                      onClick={() => setConfirmingRemove(false)}
                      className="min-h-[44px] px-3.5 rounded-xl border text-[13px] font-semibold cursor-pointer disabled:opacity-50"
                      style={{
                        backgroundColor: 'var(--color-surface-card)',
                        borderColor: 'var(--color-border-strong)',
                        color: 'var(--color-text-primary)',
                      }}
                    >
                      Giữ lại ảnh
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={actionsDisabled}
                    onClick={() => fileInputRef.current?.click()}
                    className="flex-1 min-h-[44px] px-4 rounded-xl text-[14px] font-bold cursor-pointer disabled:opacity-50"
                    style={{
                      backgroundColor: 'var(--color-brand-primary)',
                      color: 'var(--color-brand-primary-fg)',
                    }}
                  >
                    {hasCurrentImage ? 'Chọn ảnh thay thế' : 'Chọn ảnh từ máy'}
                  </button>

                  {hasCurrentImage && (
                    <button
                      type="button"
                      disabled={actionsDisabled}
                      onClick={() => {
                        setError(null);
                        setInfoNotice(null);
                        setConfirmingRemove(true);
                      }}
                      className="min-h-[44px] px-4 rounded-xl border text-[13px] font-bold cursor-pointer disabled:opacity-50"
                      style={{
                        backgroundColor: 'var(--color-status-danger-subtle)',
                        borderColor: 'var(--color-status-danger)',
                        color: 'var(--color-status-danger-text)',
                      }}
                    >
                      Gỡ ảnh
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          <p className="text-[12px] leading-relaxed" style={{ color: 'var(--color-text-secondary)' }}>
            Định dạng hỗ trợ: JPEG, PNG hoặc WebP tĩnh · Tối đa 4 MB và 20 triệu điểm ảnh. Hệ thống
            tự nén WebP để tải nhanh trên điện thoại. Thay ảnh không làm đổi giá món hay hóa đơn cũ.
          </p>
        </div>

        {/* Footer */}
        <div
          className="px-5 py-3.5 border-t flex items-center justify-end shrink-0"
          style={{
            backgroundColor: 'var(--color-surface-subtle)',
            borderColor: 'var(--color-border-subtle)',
          }}
        >
          <button
            type="button"
            disabled={busy || reloading}
            onClick={onClose}
            className="min-h-[44px] px-4 rounded-xl border text-[14px] font-semibold cursor-pointer disabled:opacity-40"
            style={{
              backgroundColor: 'var(--color-surface-card)',
              borderColor: 'var(--color-border-strong)',
            }}
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}
