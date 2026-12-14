import * as React from 'react';
import * as primitive from '@radix-ui/react-dialog';
import { cn } from '../../lib/utils';

const Dialog = primitive.Root;
const DialogTrigger = primitive.Trigger;
const DialogPortal = primitive.Portal;
const DialogClose = primitive.Close;

const DialogOverlay = React.forwardRef<
  React.ElementRef<typeof primitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof primitive.Overlay>
>(({ className, ...props }, ref) => (
  <primitive.Overlay
    className={cn(
      'fixed inset-0 z-50 bg-black/50 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0',
      className,
    )}
    {...props}
    ref={ref}
  />
));
DialogOverlay.displayName = primitive.Overlay.displayName;

const DialogContent = React.forwardRef<
  React.ElementRef<typeof primitive.Content>,
  React.ComponentPropsWithoutRef<typeof primitive.Content>
>(({ className, children, ...props }, ref) => (
  <DialogPortal>
    <DialogOverlay />
    <primitive.Content
      ref={ref}
      className={cn(
        'fixed left-[50%] top-[50%] z-50 grid w-full max-w-lg translate-x-[-50%] translate-y-[-50%] gap-4 border bg-background p-6 shadow-lg duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[state=closed]:slide-out-to-left-1/2 data-[state=closed]:slide-out-to-top-[48%] data-[state=open]:slide-in-from-left-1/2 data-[state=open]:slide-in-from-top-[48%] sm:rounded-lg',
        className,
      )}
      {...props}
    >
      {children}
      <primitive.Close className="absolute right-4 top-4 rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:pointer-events-none data-[state=open]:bg-accent data-[state=open]:text-muted-foreground">
        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>
      </primitive.Close>
    </primitive.Content>
  </DialogPortal>
));
DialogContent.displayName = primitive.Content.displayName;

interface DialogHeaderProps {
  children: React.ReactNode;
  className?: string;
}

interface DialogFooterProps {
  children: React.ReactNode;
  className?: string;
}

const DialogHeader = ({ children, className }: DialogHeaderProps) => (
  <div className={cn('flex flex-col space-y-1.5 text-center sm:text-left', className)}>{children}</div>
);

const DialogFooter = ({ children, className }: DialogFooterProps) => (
  <div className={cn('flex flex-col-reverse sm:flex-row sm:justify-end sm:space-x-2', className)}>{children}</div>
);

const DialogTitle = primitive.Title;
const DialogDescription = primitive.Description;

DialogHeader.displayName = 'DialogHeader';
DialogFooter.displayName = 'DialogFooter';
DialogTitle.displayName = 'DialogTitle';
DialogDescription.displayName = 'DialogDescription';

/* Dialog styles based on design system */
const dialogVariants = {
  default:
    'bg-white/90 backdrop-blur-md rounded-2xl shadow-2xl max-w-full max-h-[90vh] w-full p-6 text-lg transition-all duration-300',
  sm: 'max-w-sm p-4',
  lg: 'max-w-lg p-6',
  full: 'max-w-full p-8'
};

const useDialog = (props: {
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
}) => {
  const [open, setOpen] = React.useState(props.defaultOpen ?? false);

  const onOpenChange = (open: boolean) => {
    setOpen(open);
    props.onOpenChange?.(open);
  };

  return {
    open,
    onOpenChange,
    setOpen,
    ...props
  };
};

/* ==========================================
   Shared Form Components
   ========================================== */

const FormField = ({
  label,
  children,
  ...props
}: React.LabelHTMLAttributes<HTMLLabelElement> & { children: React.ReactNode; label?: string }) => {
  return (
    <div className="space-y-1.5">
      <label className="block text-sm font-medium text-foreground">{label}</label>
      {children}
    </div>
  );
};

const FormInput = ({
  type = 'text',
  placeholder,
  value,
  onChange,
  disabled,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { type?: string; placeholder?: string; value?: string; onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void }) => {
  return (
    <input
      type={type}
      placeholder={placeholder}
      value={value}
      onChange={onChange}
      disabled={disabled}
      className="input"
      {...props}
    />
  );
};

const FormTextarea = ({
  placeholder,
  value,
  onChange,
  disabled,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { placeholder?: string; value?: string; onChange?: (e: React.ChangeEvent<HTMLTextAreaElement>) => void }) => {
  return (
    <textarea
      placeholder={placeholder}
      value={value}
      onChange={onChange}
      disabled={disabled}
      className="textarea"
      {...props}
    />
  );
};

/* ==========================================
   Notification/Toast System
   ========================================== */

const useToast = () => {
  const toast = React.useRef<any>(null);

  const notify = (options: {
    title: string;
    description: string;
    variant?: 'default' | 'destructive' | 'success' | 'warning';
    duration?: number;
  }) => {
    if (toast.current) {
      toast.current(options);
    }
  };

  return { notify };
};

const Sonner = ({ toasts, onClose }) => {
  return null; // Placeholder - use react-hot-toast instead
};

export {
  Dialog,
  DialogPortal,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
  DialogClose,
  DialogOverlay,
  FormField,
  FormInput,
  FormTextarea,
  useDialog,
  useToast,
  Sonner,
};