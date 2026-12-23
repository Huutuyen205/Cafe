import { NextResponse } from 'next/server';
import { change, hasImageColumn } from '@/modules/catalog/service';
import { compressImage, imageUrl, removeImage, requireStorage, uploadImage } from '@/modules/catalog/image-storage';
import { requireSession } from '@/server/session';
import { getDb } from '@/server/db';
import { writeAuditLog } from '@/server/audit';
import { AppError, toErrorResponse } from '@/server/errors';

type Context = { params: Promise<{ id: string }> };
const conflict = () => new AppError(409, 'IMAGE_CHANGED', 'Ảnh đã được thay đổi. Vui lòng tải lại thực đơn.');

async function save(request: Request, context: Context, upload: boolean) {
  try {
    const auth = await requireSession(['OWNER', 'MANAGER']);
    const { id } = await context.params;
    const expected = request.headers.get('X-Current-Image');
    if (!expected || !id || id.includes('\0'))
      throw new AppError(400, 'VALIDATION_ERROR', 'Thiếu thông tin món hoặc ảnh hiện tại.');
    requireStorage();
    if (!await hasImageColumn(getDb()))
      throw new AppError(503, 'IMAGE_STORAGE_UNAVAILABLE', 'Chưa cập nhật cơ sở dữ liệu cho ảnh món.');
    const item = await getDb().menuItem.findUnique({ where: { id }, select: { imageKey: true } });
    if (!item) throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy món.');
    if (expected !== (imageUrl(item.imageKey) ?? 'none') || (!upload && !item.imageKey)) throw conflict();

    // Keep network and image processing outside the row lock.
    const key = upload ? await uploadImage(await compressImage(request)) : null;
    try {
      await change(auth, async tx => {
        const result = await tx.menuItem.updateMany({
          where: { id, imageKey: item.imageKey }, data: { imageKey: key },
        });
        if (!result.count) throw conflict();
        await writeAuditLog(tx, {
          actorId: auth.user.id, targetType: 'MenuItem', targetId: id,
          action: upload ? 'IMAGE_SET' : 'IMAGE_REMOVE', detail: JSON.stringify({ replaced: !!item.imageKey }),
        });
      });
    } catch (error) {
      // A transport error during commit is ambiguous. Never delete a potentially live image.
      if (key && error instanceof AppError) await removeImage(key);
      throw error;
    }
    const cleanupPending = item.imageKey ? !await removeImage(item.imageKey) : false;
    return NextResponse.json({ imageUrl: imageUrl(key) ?? null, cleanupPending });
  } catch (error) { return toErrorResponse(error); }
}

export function PUT(request: Request, context: Context) { return save(request, context, true); }
export function DELETE(request: Request, context: Context) { return save(request, context, false); }
