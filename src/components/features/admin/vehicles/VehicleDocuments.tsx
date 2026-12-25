import { useState } from 'react';
import { toast } from 'sonner';
import { hasPermission } from '@/auth/permissions';
import { getErrorMessage } from '@/utils/error';
import { queryClient } from '@/lib/query-client';
import { useAuthStore } from '@/stores/auth';
import { downloadVehicleDocument, getGetVehicleQueryKey, getListVehiclesQueryKey, useUploadVehicleDocument } from '@/api/endpoints/vehicles/vehicles';
import type { DocEntry, Vehicle } from '@/api/models';
import { DocumentsPanel, VEHICLE_DOC_SLOTS } from '@/components/features/admin/DocumentsPanel';
import { EntityPhoto } from '@/components/features/admin/EntityPhoto';

// ---------- Photo (documents["photo"]) ----------

export function VehiclePhoto({
  vehicleId,
  photo,
}: {
  vehicleId: string;
  photo?: DocEntry;
}) {
  const permissions = useAuthStore((s) => s.permissions);
  const canUpload =
    hasPermission(permissions, 'vehicle:manage') || hasPermission(permissions, 'document:write');
  const upload = useUploadVehicleDocument();

  return (
    <EntityPhoto
      photo={photo}
      label="Ảnh xe"
      canUpload={canUpload}
      uploading={upload.isPending}
      resolveViewUrl={async () => {
        const res = await downloadVehicleDocument(vehicleId, 'photo', { view: 'inline' });
        return res.data?.url;
      }}
      onUpload={(file) => {
        if (upload.isPending) return;
        upload.mutate(
          { id: vehicleId, data: { file, doc_type: 'photo' } },
          {
            onSuccess: () => {
              void queryClient.invalidateQueries({ queryKey: getGetVehicleQueryKey(vehicleId) });
              void queryClient.invalidateQueries({ queryKey: getListVehiclesQueryKey() });
              toast.success('Đã cập nhật ảnh xe');
            },
            onError: (err) => toast.error(getErrorMessage(err)),
          },
        );
      }}
    />
  );
}

// ---------- Documents ----------

export function VehicleDocuments({
  vehicleId,
  documents,
}: {
  vehicleId: string;
  documents: Vehicle['documents'];
}) {
  const permissions = useAuthStore((s) => s.permissions);
  const canUpload =
    hasPermission(permissions, 'vehicle:manage') || hasPermission(permissions, 'document:write');
  const upload = useUploadVehicleDocument();
  const [downloading, setDownloading] = useState<string | null>(null);

  const onUpload = (file: File, docType: string) => {
    if (upload.isPending) return;
    upload.mutate(
      { id: vehicleId, data: { file, doc_type: docType } },
      {
        onSuccess: () => {
          void queryClient.invalidateQueries({ queryKey: getGetVehicleQueryKey(vehicleId) });
          toast.success(`Đã tải lên giấy tờ "${VEHICLE_DOC_SLOTS.find((s) => s.type === docType)?.label ?? docType}"`);
        },
        onError: (err) => toast.error(getErrorMessage(err)),
      },
    );
  };

  const onDownload = async (docType: string) => {
    setDownloading(docType);
    try {
      // Presigned URL 900s — xin mới mỗi lần, không lưu lại.
      const res = await downloadVehicleDocument(vehicleId, docType);
      const url = res.data?.url;
      if (url) window.open(url, '_blank', 'noopener');
      else toast.error('Không nhận được URL tải xuống.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setDownloading(null);
    }
  };

  return (
    <DocumentsPanel
      documents={documents}
      slots={VEHICLE_DOC_SLOTS}
      canUpload={canUpload}
      canDownload
      uploading={upload.isPending}
      downloading={downloading}
      onUpload={onUpload}
      onDownload={(t) => void onDownload(t)}
    />
  );
}
