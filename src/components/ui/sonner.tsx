import { Toaster as Sonner } from "sonner";

type ToasterProps = React.ComponentProps<typeof Sonner>;

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      className="toaster group"
      toastOptions={{
        classNames: {
          toast:
            "group toast group-[.toaster]:text-foreground !rounded-none !border-0 !bg-[linear-gradient(180deg,var(--panel-top),var(--panel-bottom))] !shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--foreground)_16%,transparent)] [clip-path:polygon(0_0,calc(100%-0.625rem)_0,100%_0.625rem,100%_100%,0_100%)]",
          description: "group-[.toast]:text-muted-foreground",
          actionButton:
            "group-[.toast]:!rounded-none group-[.toast]:bg-primary group-[.toast]:text-primary-foreground",
          cancelButton:
            "group-[.toast]:!rounded-none group-[.toast]:bg-muted group-[.toast]:text-muted-foreground",
        },
      }}
      {...props}
    />
  );
};

export { Toaster };
