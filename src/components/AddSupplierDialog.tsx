import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";

interface AddSupplierDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSupplierAdded?: () => void;
}

export function AddSupplierDialog({ open, onOpenChange, onSupplierAdded }: AddSupplierDialogProps) {
  const [supplierName, setSupplierName] = useState("");
  const [openingBalance, setOpeningBalance] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!supplierName.trim()) {
      toast.error("Supplier name is required");
      return;
    }

    setLoading(true);

    try {
      // Check if supplier already exists
      const { data: existing } = await supabase
        .from('supplier_settings')
        .select('supplier_name')
        .eq('supplier_name', supplierName.trim())
        .maybeSingle();

      if (existing) {
        toast.error("Supplier already exists");
        setLoading(false);
        return;
      }

      // Create supplier settings
      const { error } = await supabase
        .from('supplier_settings')
        .insert({
          supplier_name: supplierName.trim(),
          opening_balance: openingBalance ? parseFloat(openingBalance) : 0,
          phone_number: phoneNumber.trim() || null,
          notification_enabled: false,
        });

      if (error) throw error;

      toast.success("Supplier added successfully");
      
      // Reset form
      setSupplierName("");
      setOpeningBalance("");
      setPhoneNumber("");
      onOpenChange(false);
      
      // Notify parent to refresh
      if (onSupplierAdded) onSupplierAdded();
      
      // Navigate to new supplier page
      const supplierPath = supplierName.toLowerCase().replace(/\s+/g, '-');
      navigate(`/supplier/${supplierPath}`);
    } catch (error: any) {
      console.error("Error adding supplier:", error);
      toast.error("Failed to add supplier");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add New Supplier</DialogTitle>
          <DialogDescription>
            Enter the supplier details to create a new account
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="supplier-name">Supplier Name *</Label>
            <Input
              id="supplier-name"
              value={supplierName}
              onChange={(e) => setSupplierName(e.target.value)}
              placeholder="Enter supplier name"
              required
            />
          </div>

          <div>
            <Label htmlFor="opening-balance">Opening Balance</Label>
            <Input
              id="opening-balance"
              type="number"
              step="0.01"
              value={openingBalance}
              onChange={(e) => setOpeningBalance(e.target.value)}
              placeholder="0.00"
            />
          </div>

          <div>
            <Label htmlFor="phone-number">Phone Number</Label>
            <Input
              id="phone-number"
              type="tel"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
              placeholder="Enter phone number"
            />
          </div>

          <div className="flex gap-3">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} className="flex-1">
              Cancel
            </Button>
            <Button type="submit" disabled={loading} className="flex-1">
              {loading ? "Adding..." : "Add Supplier"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
