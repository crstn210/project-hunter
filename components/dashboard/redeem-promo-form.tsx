"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { Loader2, Gift } from "lucide-react";
import { redeemPromoCodeAction } from "@/app/actions/redeem-promo";

export function RedeemPromoForm() {
    const [code, setCode] = useState("");
    const [isLoading, setIsLoading] = useState(false);

    const handleRedeem = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!code.trim()) return;

        setIsLoading(true);
        const res = await redeemPromoCodeAction(code);
        setIsLoading(false);

        if (res.success) {
            toast.success("Promo Code Redeemed!", { description: res.message });
            setCode("");
        } else {
            toast.error("Invalid Code", { description: res.error });
        }
    };

    return (
        <form onSubmit={handleRedeem} className="flex gap-2 w-full mt-4">
            <Input
                placeholder="Enter promo code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                disabled={isLoading}
                className="bg-white"
            />
            <Button disabled={isLoading || !code.trim()} type="submit" variant="secondary">
                {isLoading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Gift className="h-4 w-4 mr-2 text-violet-500" />}
                Redeem
            </Button>
        </form>
    );
}
