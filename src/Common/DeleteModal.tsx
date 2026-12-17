import React from 'react';
import { AlertTriangle, Trash2 } from 'lucide-react';
import { Button } from '../components/ui/button';
import toast from 'react-hot-toast';

interface DeleteModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
  title: string;
  message: string;
  successMessage?: string;
  loading?: boolean;
}

export default function DeleteModal({ isOpen, onClose, onConfirm, title, message, successMessage = "Deleted successfully!", loading = false }: DeleteModalProps) {

  if (!isOpen) return null;

  const handleConfirm = async () => {
    try {
      await onConfirm();
      toast.success(successMessage);
      onClose();
    } catch (error) {
      console.error('Delete operation failed:', error);
      toast.error('Failed to delete item');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm animate-in fade-in duration-150"
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading) onClose();
      }}
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-border/70 bg-card shadow-large animate-in zoom-in-95 duration-150">
        <div className="flex items-start gap-4 p-6">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-destructive/10 text-destructive">
            <Trash2 className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h3 id="delete-modal-title" className="text-base font-semibold tracking-tight text-foreground">
              {title}
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{message}</p>
          </div>
        </div>
        <div className="flex items-center justify-end gap-2 border-t border-border/60 bg-muted/30 px-6 py-4">
          <Button onClick={onClose} variant="outline" disabled={loading}>
            Cancel
          </Button>
          <Button
            onClick={handleConfirm}
            variant="destructive"
            loading={loading}
            disabled={loading}
          >
            <AlertTriangle className="h-4 w-4" />
            Delete
          </Button>
        </div>
      </div>
    </div>
  );
}
