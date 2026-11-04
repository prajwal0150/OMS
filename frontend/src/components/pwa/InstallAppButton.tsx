import { useState } from 'react';
import toast from 'react-hot-toast';
import { Download, Share, SquarePlus } from 'lucide-react';
import { Button, Modal, type ButtonSize, type ButtonVariant } from '../ui';
import { useInstallPrompt } from '../../hooks/useInstallPrompt';

/** Step-by-step Add to Home Screen guidance for iPhone and iPad Safari. */
export function IosInstallInstructions({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Install Heavenly Path"
      description="Safari on iPhone and iPad installs apps from the Share menu."
      size="sm"
      footer={
        <Button size="sm" onClick={onClose}>
          Got it
        </Button>
      }
    >
      <ol className="space-y-2 text-sm text-slate-700">
        <li className="flex items-start gap-2">
          <Share className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
          <span>
            Tap the <strong>Share</strong> button in Safari&apos;s toolbar.
          </span>
        </li>
        <li className="flex items-start gap-2">
          <SquarePlus className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
          <span>
            Scroll down and choose <strong>Add to Home Screen</strong>.
          </span>
        </li>
        <li className="flex items-start gap-2">
          <Download className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
          <span>
            Tap <strong>Add</strong>. Heavenly Path opens from your home screen like any other app.
          </span>
        </li>
      </ol>
    </Modal>
  );
}

export interface InstallAppButtonProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  label?: string;
}

/**
 * "Install app" control. Renders nothing when the app is already installed or
 * the browser offers no install path, so it is safe to place anywhere.
 */
export function InstallAppButton({
  variant = 'outline',
  size = 'sm',
  className = '',
  label = 'Install app',
}: InstallAppButtonProps) {
  const { state, install } = useInstallPrompt();
  const [iosOpen, setIosOpen] = useState(false);

  if (state === 'installed' || state === 'unsupported') return null;

  const onClick = async () => {
    if (state === 'ios') {
      setIosOpen(true);
      return;
    }
    const outcome = await install();
    if (outcome === 'accepted') toast.success('Heavenly Path is being installed.');
  };

  return (
    <>
      <Button variant={variant} size={size} className={className} onClick={() => void onClick()}>
        <Download className="h-3.5 w-3.5" aria-hidden />
        {label}
      </Button>
      <IosInstallInstructions open={iosOpen} onClose={() => setIosOpen(false)} />
    </>
  );
}

export default InstallAppButton;
