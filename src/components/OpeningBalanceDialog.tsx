import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface OpeningBalanceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  supplierName: string;
  onBalanceUpdated: () => void;
}

export function OpeningBalanceDialog({ open, onOpenChange, supplierName, onBalanceUpdated }: OpeningBalanceDialogProps) {
  const [balance, setBalance] = useState("");
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);

  useEffect(() => {
    if (open) {
      fetchCurrentBalance();
    }
  }, [open, supplierName]);

  const fetchCurrentBalance = async () => {
    setFetching(true);
    const { data } = await supabase
      .from('supplier_settings')
      .select('opening_balance')
      .eq('supplier_name', supplierName)
      .single();

    if (data) {
      setBalance(data.opening_balance?.toString() || "0");
    }
    setFetching(false);
  };

  const handleSave = async () => {
    const balanceAmount = parseFloat(balance);
    if (isNaN(balanceAmount)) {
      toast.error("Please enter a valid amount");
      return;
    }

    setLoading(true);
    const { error } = await supabase
      .from('supplier_settings')
      .update({ opening_balance: balanceAmount })
      .eq('supplier_name', supplierName);

    if (error) {
      toast.error("Failed to update opening balance");
      console.error(error);
    } else {
      toast.success("Opening balance updated successfully");
      onBalanceUpdated();
      onOpenChange(false);
    }
    setLoading(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Set Opening Balance</DialogTitle>
          <DialogDescription>
            Set the opening balance for {supplierName}. This will be added to all calculations.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="opening-balance">Opening Balance (₹)</Label>
            <Input
              id="opening-balance"
              type="number"
              placeholder="0.00"
              value={balance}
              onChange={(e) => setBalance(e.target.value)}
              disabled={fetching}
            />
            <p className="text-xs text-muted-foreground">
              Enter the previous outstanding amount for this supplier
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={loading}>
            {loading ? "Saving..." : "Save Balance"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}