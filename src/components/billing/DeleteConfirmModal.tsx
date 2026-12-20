import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Trash2 } from 'lucide-react';
import { Button, Input, Label, Modal } from '@/components/ui';

export const DeleteConfirmModal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  requirePassword?: boolean;
  onConfirm: (password: string) => { ok: boolean; error?: string } | void;
}> = ({ open, onClose, title, requirePassword = false, onConfirm }) => {
  const { t } = useTranslation();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const res = onConfirm(password);
    if (res && !res.ok) {
      setError(res.error || 'Confirmation failed');
      return;
    }
    setPassword('');
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title={requirePassword ? t('app.permanentDelete') : t('app.delete')}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <p className="text-sm text-slate-700">
          {requirePassword
            ? `Permanently delete "${title}"? This action cannot be undone.`
            : `Move "${title}" to the Recycle Bin? You can restore it anytime.`}
        </p>
        {requirePassword && (
          <div>
            <Label>{t('safety.enterPassword')}</Label>
            <Input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Owner password"
              required
            />
            {error && <p className="mt-1 text-xs font-semibold text-red-600">{error}</p>}
          </div>
        )}
        <div className="flex gap-2 justify-end">
          <Button variant="outline" onClick={onClose}>{t('app.cancel')}</Button>
          <Button type="submit" variant="destructive">
            <Trash2 className="h-4 w-4" />
            {requirePassword ? t('app.permanentDelete') : t('app.delete')}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
