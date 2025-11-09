import { useState } from "react";
import { format } from "date-fns";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface EntryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  date: Date;
  supplierName: string;
  onSave: (entry: any) => void;
  existingEntry?: {
    id: string;
    total_amount: number;
    paid_amount?: number;
    notes: string | null;
  };
}

export function EntryDialog({ open, onOpenChange, date, supplierName, onSave, existingEntry }: EntryDialogProps) {
  const [amount, setAmount] = useState(existingEntry?.total_amount?.toString() || "");
  const [paidAmount, setPaidAmount] = useState(existingEntry?.paid_amount?.toString() || "");
  const [notes, setNotes] = useState(existingEntry?.notes || "");
  const [saving, setSaving] = useState(false);

  const isEditMode = !!existingEntry;

  const handleSave = async () => {
    if (!amount || parseFloat(amount) <= 0) {
      toast.error("Please enter a valid total amount");
      return;
    }

    const paid = paidAmount ? parseFloat(paidAmount) : 0;
    const total = parseFloat(amount);

    if (paid < 0) {
      toast.error("Paid amount cannot be negative");
      return;
    }

    setSaving(true);
    
    if (isEditMode && existingEntry) {
      // Update existing entry
      const { data, error } = await supabase
        .from('supplier_entries')
        .update({
          total_amount: total,
          paid_amount: paid,
          notes: notes || null,
        })
        .eq('id', existingEntry.id)
        .select()
        .single();

      setSaving(false);

      if (error) {
        toast.error("Failed to update entry");
        console.error(error);
        return;
      }

      toast.success("Entry updated successfully!");
      onSave(data);
    } else {
      // Create new entry
      const now = new Date();
      const dateString = format(date, 'yyyy-MM-dd');
      const timeString = format(now, 'HH:mm:ss');
      const receiptId = `${supplierName.replace(/\s+/g, '-')}-${dateString}-${timeString.replace(/:/g, '')}`;

      const { data, error } = await supabase
        .from('supplier_entries')
        .insert({
          supplier_name: supplierName,
          date: dateString,
          time: timeString,
          total_amount: total,
          paid_amount: paid,
          notes: notes || null,
          receipt_id: receiptId,
        })
        .select()
        .single();

      setSaving(false);

      if (error) {
        toast.error("Failed to save entry");
        console.error(error);
        return;
      }

      toast.success("Entry saved successfully!");
      onSave(data);
    }
    
    if (!isEditMode) {
      setAmount("");
      setPaidAmount("");
      setNotes("");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{isEditMode ? 'Edit Entry' : 'Add Entry'}</DialogTitle>
          <DialogDescription>
            {isEditMode ? 'Update the entry details' : `Enter the total amount for ${supplierName} on ${format(date, 'MMMM d, yyyy')}`}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="supplier">Supplier</Label>
            <Input id="supplier" value={supplierName} disabled />
          </div>

          <div className="space-y-2">
            <Label htmlFor="date">Date</Label>
            <Input id="date" value={format(date, 'MMMM d, yyyy')} disabled />
          </div>

          <div className="space-y-2">
            <Label htmlFor="time">Time</Label>
            <Input id="time" value={format(new Date(), 'hh:mm a')} disabled />
          </div>

          <div className="space-y-2">
            <Label htmlFor="amount">Total Amount (₹) *</Label>
            <Input
              id="amount"
              type="number"
              placeholder="Enter total amount"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="text-lg font-semibold"
              autoFocus
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="paidAmount">Paid Amount (₹)</Label>
            <Input
              id="paidAmount"
              type="number"
              placeholder="Enter paid amount"
              value={paidAmount}
              onChange={(e) => setPaidAmount(e.target.value)}
              className="text-lg font-semibold"
            />
            {amount && paidAmount && (
              <p className={`text-sm font-medium ${
                parseFloat(paidAmount) > parseFloat(amount) 
                  ? 'text-green-600' 
                  : 'text-muted-foreground'
              }`}>
                {parseFloat(paidAmount) > parseFloat(amount) 
                  ? `Extra Payment: ₹${(parseFloat(paidAmount) - parseFloat(amount)).toFixed(2)}` 
                  : `Outstanding: ₹${(parseFloat(amount) - parseFloat(paidAmount)).toFixed(2)}`
                }
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes">Notes (optional)</Label>
            <Textarea
              id="notes"
              placeholder="Add any notes..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
            />
          </div>
        </div>

        <div className="flex gap-3">
          <Button variant="outline" onClick={() => onOpenChange(false)} className="flex-1">
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={saving} className="flex-1" size="lg">
            {saving ? "Saving..." : (isEditMode ? "Update Entry" : "Save Entry")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
