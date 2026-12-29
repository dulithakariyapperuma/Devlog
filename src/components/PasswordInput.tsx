import { useState, type ComponentProps } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Input } from "@/components/ui/input";

/** A password field with a button to see what you typed. */
export default function PasswordInput({ className = "", ...props }: Omit<ComponentProps<typeof Input>, "type">) {
    const [visible, setVisible] = useState(false);
    const Icon = visible ? EyeOff : Eye;
    return (
        <div className="relative">
            <Input {...props} type={visible ? "text" : "password"} className={`pr-10 ${className}`} />
            <button
                type="button"
                aria-label={visible ? "Hide password" : "Show password"}
                onClick={() => setVisible(!visible)}
                className="absolute right-1 top-1/2 -translate-y-1/2 p-2 rounded-md text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors"
            >
                <Icon className="h-4 w-4" />
            </button>
        </div>
    );
}
