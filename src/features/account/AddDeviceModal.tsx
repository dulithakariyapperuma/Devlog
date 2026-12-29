import { useEffect, useState } from "react";
import { toast } from "sonner";
import CopyButton from "@/components/CopyButton";
import Notice from "@/components/Notice";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/features/auth/AuthContext";
import CodeInput from "@/features/auth/CodeInput";
import { checkCode, getDevices, startDevice, type NewDevice } from "@/features/auth/authService";
import { useFormAction } from "@/hooks/use-form-action";

/** Turns on two-step sign-in, or adds another phone to it. */
export default function AddDeviceModal({ onClose }: { onClose: () => void }) {
    const { refreshAccount } = useAuth();
    const [device, setDevice] = useState<NewDevice | null>(null);
    const [code, setCode] = useState("");
    const { busy, error, run } = useFormAction();

    useEffect(() => {
        let closed = false;
        run(async () => {
            const known = await getDevices();
            let number = known.length + 1;
            while (known.some((d) => d.name === `Phone ${number}`)) number++;
            const started = await startDevice(`Phone ${number}`);
            if (!closed) setDevice(started);
        });
        return () => { closed = true; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const finish = async (value: string) => {
        const worked = await run(async () => {
            await checkCode(device!.id, value);
            await refreshAccount();
        });
        if (!worked) return setCode("");
        toast.success("Two-step sign-in is on.");
        onClose();
    };

    return (
        <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
            <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>Two-step sign-in</DialogTitle>
                    <DialogDescription>After your password, you type a code from your phone. Someone who finds out your password still can't get in.</DialogDescription>
                </DialogHeader>
                {error && <Notice kind="error">{error}</Notice>}
                {device ? (
                    <ol className="space-y-5 text-sm">
                        <li>
                            <p className="font-medium text-foreground">1. Get an authenticator app on your phone</p>
                            <p className="text-muted-foreground mt-1">Google Authenticator and Microsoft Authenticator are free. If you have one already, use that.</p>
                        </li>
                        <li>
                            <p className="font-medium text-foreground">2. In the app, add an account and scan this</p>
                            <img src={device.qrCode} alt="QR code for your authenticator app" className="mt-3 h-44 w-44 rounded-lg border border-border bg-white p-2" />
                            <p className="text-muted-foreground mt-3 mb-1.5">Can't scan? Type this key into the app:</p>
                            <div className="flex items-center gap-2">
                                <code className="min-w-0 flex-1 rounded-md bg-muted px-2.5 py-2 text-xs break-all">{device.secret}</code>
                                <CopyButton text={device.secret} what="key" />
                            </div>
                        </li>
                        <li>
                            <Label htmlFor="device-code" className="font-medium text-foreground">3. Type the 6 numbers the app shows now</Label>
                            <div className="mt-2"><CodeInput id="device-code" value={code} onChange={setCode} onComplete={finish} disabled={busy} /></div>
                            <p className="text-muted-foreground h-5 mt-1" role="status">{busy && "Checking…"}</p>
                        </li>
                    </ol>
                ) : (
                    !error && <p className="py-10 text-center text-sm text-muted-foreground" role="status">One moment…</p>
                )}
                <div className="flex justify-end"><Button variant="ghost" onClick={onClose}>Cancel</Button></div>
            </DialogContent>
        </Dialog>
    );
}
