/**
 * Tải chứng từ trước rồi mới ghi tiền: nếu tải lỗi thì ném lỗi ra
 * ngoài và KHÔNG gọi bước ghi tiền (tránh phiếu có tiền mà mất ảnh).
 * Không có chứng từ thì ghi tiền luôn với proof_key rỗng.
 */
export async function recordWithProof(
  proof: File | undefined,
  upload: (file: File) => Promise<string | undefined>,
  record: (proofKey?: string) => Promise<void>,
): Promise<void> {
  let proofKey: string | undefined;
  if (proof) {
    proofKey = await upload(proof);
    if (!proofKey) {
      throw new Error('Không nhận được mã tệp chứng từ.');
    }
  }
  await record(proofKey);
}
