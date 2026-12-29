import PasswordInput from "@/components/PasswordInput";
import { Label } from "@/components/ui/label";
import { PASSWORD_LENGTH } from "./authService";

interface Props {
    password: string;
    repeated: string;
    onPassword: (value: string) => void;
    onRepeated: (value: string) => void;
    label?: string;
}

/** What is wrong with a new password, or "" when it is fine. */
export function passwordProblem(password: string, repeated: string): string {
    if (password.length < PASSWORD_LENGTH) return `Please use at least ${PASSWORD_LENGTH} characters for your password.`;
    if (password !== repeated) return "The two passwords are not the same.";
    return "";
}

/** A new password, typed twice. */
export default function NewPasswordFields({ password, repeated, onPassword, onRepeated, label = "Password" }: Props) {
    return (
        <>
            <div className="space-y-2">
                <Label htmlFor="new-password">{label}</Label>
                <PasswordInput id="new-password" value={password} onChange={(e) => onPassword(e.target.value)} required autoComplete="new-password" aria-describedby="password-hint" />
                <p id="password-hint" className="text-xs text-muted-foreground">At least {PASSWORD_LENGTH} characters. A few words together work well.</p>
            </div>
            <div className="space-y-2">
                <Label htmlFor="repeat-password">Type it again</Label>
                <PasswordInput id="repeat-password" value={repeated} onChange={(e) => onRepeated(e.target.value)} required autoComplete="new-password" />
            </div>
        </>
    );
}
