import { format } from "date-fns";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Share2, Printer, Trash2, MessageCircle, Edit, Check } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { useState, useEffect } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";

interface ReceiptDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  entry: {
    id?: string;
    supplier_name: string;
    date: string;
    time: string;
    total_amount: number;
    paid_amount?: number;
    notes: string | null;
    receipt_id: string;
    payment_completed?: boolean;
  };
  onEntryDeleted?: () => void;
  onEditEntry?: () => void;
}

export function ReceiptDialog({ open, onOpenChange, entry, onEntryDeleted, onEditEntry }: ReceiptDialogProps) {
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [paymentCompleted, setPaymentCompleted] = useState(entry.payment_completed || false);
  const [sendingWhatsApp, setSendingWhatsApp] = useState(false);
  const [earlierBalance, setEarlierBalance] = useState(0);
  const [openingBalance, setOpeningBalance] = useState(0);
  const [loading, setLoading] = useState(true);
  const [showEarlierBalance, setShowEarlierBalance] = useState(true);
  const [showOpeningBalance, setShowOpeningBalance] = useState(false);

  useEffect(() => {
    if (open && entry.id) {
      calculateEarlierBalance();
    }
  }, [open, entry.id]);

  const calculateEarlierBalance = async () => {
    setLoading(true);
    
    // Get supplier settings
    const { data: settings } = await supabase
      .from('supplier_settings')
      .select('opening_balance')
      .eq('supplier_name', entry.supplier_name)
      .single();

    // Get all entries before this date
    const { data: previousEntries } = await supabase
      .from('supplier_entries')
      .select('total_amount, paid_amount')
      .eq('supplier_name', entry.supplier_name)
      .eq('archived', false)
      .lt('date', entry.date)
      .order('date', { ascending: true });

    const supplierOpeningBalance = settings?.opening_balance || 0;
    const totalSupplied = previousEntries?.reduce((sum, e) => sum + Number(e.total_amount), 0) || 0;
    const totalPaid = previousEntries?.reduce((sum, e) => sum + Number(e.paid_amount || 0), 0) || 0;
    
    setOpeningBalance(supplierOpeningBalance);
    setEarlierBalance(supplierOpeningBalance + totalSupplied - totalPaid);
    setLoading(false);
  };
  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  };

  const todaySupplied = entry.total_amount || 0;
  const todayPaid = entry.paid_amount || 0;
  const todayOutstanding = todaySupplied - todayPaid;
  const newBalance = earlierBalance + todayOutstanding;

  const handleShare = () => {
    const text = `
━━━━━━ VNR Smart-Book ━━━━━━
Shop: Nuzvid, Eluru District
Phone: 8008609714

Supplier: ${entry.supplier_name}
Date: ${format(new Date(entry.date), 'dd/MM/yyyy')}
Time: ${entry.time}

━━━ Balance Summary ━━━
Earlier Balance: ${formatCurrency(earlierBalance)}

Today's Transaction:
Supplied: ${formatCurrency(todaySupplied)}
Paid: ${formatCurrency(todayPaid)}
${todayOutstanding >= 0 ? `Outstanding: ${formatCurrency(todayOutstanding)}` : `Extra Paid: ${formatCurrency(Math.abs(todayOutstanding))}`}

New Balance: ${formatCurrency(newBalance)}

${entry.notes ? `Notes: ${entry.notes}\n` : ''}Receipt ID: ${entry.receipt_id}
━━━━━━━━━━━━━━━━━━━━━━━━━━
    `.trim();

    if (navigator.share) {
      navigator.share({
        title: 'Receipt',
        text: text,
      }).catch(() => {
        navigator.clipboard.writeText(text);
        toast.success("Receipt copied to clipboard!");
      });
    } else {
      navigator.clipboard.writeText(text);
      toast.success("Receipt copied to clipboard!");
    }
  };

  const handlePrint = () => {
    window.print();
    toast.success("Opening print dialog...");
  };

  const handleDelete = async () => {
    if (!entry.id) {
      toast.error("Cannot delete entry without ID");
      return;
    }

    const { error } = await supabase
      .from('supplier_entries')
      .delete()
      .eq('id', entry.id);

    if (error) {
      toast.error("Failed to delete entry");
      console.error(error);
    } else {
      toast.success("Entry deleted successfully");
      onEntryDeleted?.();
      onOpenChange(false);
      setShowDeleteDialog(false);
    }
  };

  const handlePaymentStatusChange = async (checked: boolean) => {
    if (!entry.id) return;
    
    const { error } = await supabase
      .from('supplier_entries')
      .update({ payment_completed: checked })
      .eq('id', entry.id);

    if (error) {
      toast.error("Failed to update payment status");
      console.error(error);
    } else {
      setPaymentCompleted(checked);
      toast.success(checked ? "Marked as paid!" : "Payment status updated");
      onEntryDeleted?.(); // Refresh the data
    }
  };

  const handleSendWhatsApp = async () => {
    setSendingWhatsApp(true);
    
    try {
      const message = `
━━━━━━ VNR Smart-Book ━━━━━━
Shop: Nuzvid, Eluru District
Phone: 8008609714

Supplier: ${entry.supplier_name}
Date: ${format(new Date(entry.date), 'dd/MM/yyyy')}
Time: ${entry.time}

━━━ Balance Summary ━━━
Earlier Balance: ${formatCurrency(earlierBalance)}

Today's Transaction:
Supplied: ${formatCurrency(todaySupplied)}
Paid: ${formatCurrency(todayPaid)}
${todayOutstanding >= 0 ? `Outstanding: ${formatCurrency(todayOutstanding)}` : `Extra Paid: ${formatCurrency(Math.abs(todayOutstanding))}`}

New Balance: ${formatCurrency(newBalance)}

${entry.notes ? `Notes: ${entry.notes}\n` : ''}Receipt ID: ${entry.receipt_id}
━━━━━━━━━━━━━━━━━━━━━━━━━━
      `.trim();

      const { data, error } = await supabase.functions.invoke('send-whatsapp-notification', {
        body: {
          supplierName: entry.supplier_name,
          phoneNumber: '8008609714',
          message: message,
        }
      });

      if (error) throw error;

      if (data?.whatsappUrl) {
        window.open(data.whatsappUrl, '_blank');
        toast.success("Opening WhatsApp...");
      }
    } catch (error) {
      console.error('WhatsApp error:', error);
      toast.error("Failed to send WhatsApp message");
    } finally {
      setSendingWhatsApp(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Receipt Generated</DialogTitle>
          <DialogDescription>Entry saved successfully</DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        ) : (
          <>
            <div className="border-2 border-dashed rounded-lg p-6 space-y-4 bg-card">
              <div className="text-center border-b pb-4">
                <h2 className="text-2xl font-bold text-primary mb-1">VNR Smart-Book</h2>
                <p className="text-xs text-muted-foreground">Shop: Nuzvid, Eluru District</p>
                <p className="text-xs text-muted-foreground">Phone: 8008609714</p>
              </div>

              <div className="text-center py-2 bg-primary/5 rounded-lg">
                <p className="text-sm text-muted-foreground">Supplier</p>
                <h3 className="font-bold text-xl text-primary">{entry.supplier_name}</h3>
              </div>

              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-muted-foreground block">Date</span>
                  <span className="font-semibold">{format(new Date(entry.date), 'dd/MM/yyyy')}</span>
                </div>
                <div className="text-right">
                  <span className="text-muted-foreground block">Time</span>
                  <span className="font-semibold">{entry.time}</span>
                </div>
              </div>

              {/* Balance Display Options */}
              <div className="space-y-2 border-t pt-3">
                <div className="flex items-center justify-between">
                  <Label htmlFor="show-earlier" className="text-sm cursor-pointer">Show Earlier Balance</Label>
                  <Checkbox 
                    id="show-earlier"
                    checked={showEarlierBalance}
                    onCheckedChange={(checked) => setShowEarlierBalance(checked === true)}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="show-opening" className="text-sm cursor-pointer">Show Opening Balance</Label>
                  <Checkbox 
                    id="show-opening"
                    checked={showOpeningBalance}
                    onCheckedChange={(checked) => setShowOpeningBalance(checked === true)}
                  />
                </div>
              </div>

              {/* Opening Balance */}
              {showOpeningBalance && (
                <div className="bg-purple-50 dark:bg-purple-950/20 p-3 rounded-lg border border-purple-200">
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-medium text-purple-900 dark:text-purple-100">Opening Balance (Start):</span>
                    <span className="text-lg font-bold text-purple-600">
                      {formatCurrency(openingBalance)}
                    </span>
                  </div>
                </div>
              )}

              {/* Earlier Balance */}
              {showEarlierBalance && (
                <div className="bg-blue-50 dark:bg-blue-950/20 p-3 rounded-lg border border-blue-200">
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-medium text-blue-900 dark:text-blue-100">Earlier Balance (Before Today):</span>
                    <span className="text-lg font-bold text-blue-600">
                      {formatCurrency(earlierBalance)}
                    </span>
                  </div>
                </div>
              )}

              {/* Today's Transaction */}
              <div className="space-y-3 border-t pt-3">
                <p className="text-sm font-semibold text-muted-foreground">Today's Transaction:</p>
                <div className="flex justify-between items-center py-2">
                  <span className="text-muted-foreground">Total Supplied:</span>
                  <span className="text-lg font-bold">
                    {formatCurrency(todaySupplied)}
                  </span>
                </div>
                <div className="flex justify-between items-center py-2 bg-green-50 dark:bg-green-950/20 px-2 rounded">
                  <span className="text-muted-foreground">Paid Today:</span>
                  <span className="text-lg font-bold text-green-600">
                    {formatCurrency(todayPaid)}
                  </span>
                </div>
                <div className={`flex justify-between items-center py-2 px-2 rounded ${
                  todayOutstanding < 0 ? 'bg-green-50 dark:bg-green-950/20' : 'bg-red-50 dark:bg-red-950/20'
                }`}>
                  <span className="font-medium">
                    {todayOutstanding < 0 ? 'Extra Paid Today:' : 'Outstanding Today:'}
                  </span>
                  <span className={`text-lg font-bold ${todayOutstanding < 0 ? 'text-green-600' : 'text-red-600'}`}>
                    {formatCurrency(Math.abs(todayOutstanding))}
                  </span>
                </div>
              </div>

              {/* New Balance */}
              <div className="bg-gradient-to-r from-primary/10 to-primary/5 p-4 rounded-lg border-2 border-primary/20">
                <div className="flex justify-between items-center">
                  <span className="text-sm font-bold text-primary">New Balance (After Today):</span>
                  <span className={`text-2xl font-bold ${newBalance > 0 ? 'text-red-600' : 'text-green-600'}`}>
                    {formatCurrency(Math.abs(newBalance))}
                  </span>
                </div>
                {newBalance < 0 && (
                  <p className="text-xs text-muted-foreground mt-1 text-center">
                    (Overpaid - Credit available)
                  </p>
                )}
              </div>

              {entry.notes && (
                <div className="border-t pt-3">
                  <p className="text-xs text-muted-foreground mb-1">Notes:</p>
                  <p className="text-sm font-medium">{entry.notes}</p>
                </div>
              )}

              <div className="border-t pt-3">
                <p className="text-xs text-muted-foreground text-center">
                  Receipt ID: {entry.receipt_id}
                </p>
              </div>
            </div>

            <div className="flex items-center space-x-2 p-3 bg-muted/30 rounded-lg">
              <Checkbox 
                id="payment-status" 
                checked={paymentCompleted}
                onCheckedChange={handlePaymentStatusChange}
              />
              <Label 
                htmlFor="payment-status" 
                className="text-sm font-medium cursor-pointer flex items-center gap-2"
              >
                {paymentCompleted && <Check className="h-4 w-4 text-green-600" />}
                Payment Completed
              </Label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Button variant="outline" onClick={handleShare} size="lg">
                <Share2 className="h-4 w-4 mr-2" />
                Share
              </Button>
              <Button variant="outline" onClick={handleSendWhatsApp} disabled={sendingWhatsApp} size="lg">
                <MessageCircle className="h-4 w-4 mr-2" />
                WhatsApp
              </Button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Button variant="outline" onClick={handlePrint} size="lg">
                <Printer className="h-4 w-4 mr-2" />
                Print
              </Button>
              {onEditEntry && (
                <Button variant="outline" onClick={onEditEntry} size="lg">
                  <Edit className="h-4 w-4 mr-2" />
                  Edit
                </Button>
              )}
            </div>

            <div className="flex gap-3">
              <Button 
                variant="destructive" 
                onClick={() => setShowDeleteDialog(true)} 
                className="flex-1" 
                size="lg"
              >
                <Trash2 className="h-4 w-4 mr-2" />
                Delete Entry
              </Button>
              <Button onClick={() => onOpenChange(false)} className="flex-1" size="lg">
                Done
              </Button>
            </div>
          </>
        )}
      </DialogContent>

      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Entry?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this entry? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Dialog>
  );
}
