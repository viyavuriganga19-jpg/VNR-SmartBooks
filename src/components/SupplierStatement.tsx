import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { format } from "date-fns";
import { toast } from "sonner";
import { Share2, Download, Calendar } from "lucide-react";
import { Switch } from "@/components/ui/switch";

interface SupplierStatementProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  supplierName: string;
}

interface StatementData {
  openingBalance: number;
  totalSupplied: number;
  totalPaid: number;
  closingBalance: number;
  entries: any[];
}

export function SupplierStatement({ open, onOpenChange, supplierName }: SupplierStatementProps) {
  const [startDate, setStartDate] = useState(format(new Date(new Date().getFullYear(), new Date().getMonth(), 1), 'yyyy-MM-dd'));
  const [endDate, setEndDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [statement, setStatement] = useState<StatementData | null>(null);
  const [loading, setLoading] = useState(false);
  const [includeOpeningBalance, setIncludeOpeningBalance] = useState(true);

  useEffect(() => {
    if (open) {
      generateStatement();
    }
  }, [open, supplierName, startDate, endDate]);

  const generateStatement = async () => {
    setLoading(true);
    
    // Fetch opening balance
    const { data: settingsData } = await supabase
      .from('supplier_settings')
      .select('opening_balance')
      .eq('supplier_name', supplierName)
      .single();

    // Fetch entries in date range
    const { data: entriesData } = await supabase
      .from('supplier_entries')
      .select('*')
      .eq('supplier_name', supplierName)
      .gte('date', startDate)
      .lte('date', endDate)
      .order('date', { ascending: true });

    const openingBalance = includeOpeningBalance ? (settingsData?.opening_balance || 0) : 0;
    const totalSupplied = entriesData?.reduce((sum, entry) => sum + Number(entry.total_amount), 0) || 0;
    const totalPaid = entriesData?.reduce((sum, entry) => sum + Number(entry.paid_amount || 0), 0) || 0;
    const closingBalance = openingBalance + totalSupplied - totalPaid;

    setStatement({
      openingBalance,
      totalSupplied,
      totalPaid,
      closingBalance,
      entries: entriesData || []
    });

    setLoading(false);
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 2,
    }).format(amount);
  };

  const handleShare = () => {
    if (!statement) return;

    const text = `
━━━━━━ VNR Smart-Book ━━━━━━
SUPPLIER STATEMENT
━━━━━━━━━━━━━━━━━━━━━━━━━━

Supplier: ${supplierName}
Period: ${format(new Date(startDate), 'dd/MM/yyyy')} to ${format(new Date(endDate), 'dd/MM/yyyy')}

${includeOpeningBalance ? `Opening Balance: ${formatCurrency(statement.openingBalance)}\n` : ''}Total Supplied: ${formatCurrency(statement.totalSupplied)}
Total Paid: ${formatCurrency(statement.totalPaid)}
━━━━━━━━━━━━━━━━━━━━━━━━━━
${includeOpeningBalance ? 'Closing Balance' : 'Net Balance'}: ${formatCurrency(statement.closingBalance)}
━━━━━━━━━━━━━━━━━━━━━━━━━━

Shop: Nuzvid, Eluru District
Phone: 8008609714
    `.trim();

    const whatsappUrl = `https://wa.me/918008609714?text=${encodeURIComponent(text)}`;
    window.open(whatsappUrl, '_blank');
  };

  const handleDownload = () => {
    if (!statement) return;

    const csvContent = [
      ['Date', 'Total Amount', 'Paid Amount', 'Outstanding'],
      ...statement.entries.map(entry => [
        format(new Date(entry.date), 'dd/MM/yyyy'),
        entry.total_amount,
        entry.paid_amount || 0,
        entry.total_amount - (entry.paid_amount || 0)
      ]),
      [],
      ['Summary', '', '', ''],
      ...(includeOpeningBalance ? [['Opening Balance', '', '', statement.openingBalance]] : []),
      ['Total Supplied', '', '', statement.totalSupplied],
      ['Total Paid', '', '', statement.totalPaid],
      [includeOpeningBalance ? 'Closing Balance' : 'Net Balance', '', '', statement.closingBalance]
    ].map(row => row.join(',')).join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${supplierName}-statement-${startDate}-to-${endDate}.csv`;
    a.click();
    toast.success("Statement downloaded");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Supplier Statement</DialogTitle>
          <DialogDescription>
            Detailed statement for {supplierName}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="start-date">Start Date</Label>
              <Input
                id="start-date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="end-date">End Date</Label>
              <Input
                id="end-date"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
          </div>

          <div className="flex items-center justify-between p-3 border rounded-lg bg-muted/30">
            <Label htmlFor="include-opening" className="cursor-pointer">Include Opening Balance</Label>
            <Switch
              id="include-opening"
              checked={includeOpeningBalance}
              onCheckedChange={setIncludeOpeningBalance}
            />
          </div>

          <Button onClick={generateStatement} disabled={loading} className="w-full">
            <Calendar className="h-4 w-4 mr-2" />
            {loading ? "Generating..." : "Generate Statement"}
          </Button>

          {statement && (
            <>
              <div className="border rounded-lg p-6 space-y-4 bg-card">
                <div className="text-center border-b pb-4">
                  <h2 className="text-2xl font-bold text-primary">VNR Smart-Book</h2>
                  <p className="text-sm text-muted-foreground">Supplier Statement</p>
                </div>

                <div className="space-y-3">
                  <div className="flex justify-between py-2 border-b">
                    <span className="text-muted-foreground">Supplier:</span>
                    <span className="font-bold text-primary">{supplierName}</span>
                  </div>
                  <div className="flex justify-between py-2 border-b">
                    <span className="text-muted-foreground">Period:</span>
                    <span className="font-medium">
                      {format(new Date(startDate), 'dd/MM/yyyy')} - {format(new Date(endDate), 'dd/MM/yyyy')}
                    </span>
                  </div>
                  {includeOpeningBalance && (
                    <div className="flex justify-between py-2 bg-blue-50 dark:bg-blue-950/20 px-3 rounded">
                      <span className="text-muted-foreground">Opening Balance:</span>
                      <span className="font-bold text-blue-600">
                        {formatCurrency(statement.openingBalance)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between py-2 px-3">
                    <span className="text-muted-foreground">Total Supplied:</span>
                    <span className="font-bold">
                      {formatCurrency(statement.totalSupplied)}
                    </span>
                  </div>
                  <div className="flex justify-between py-2 bg-green-50 dark:bg-green-950/20 px-3 rounded">
                    <span className="text-muted-foreground">Total Paid:</span>
                    <span className="font-bold text-green-600">
                      {formatCurrency(statement.totalPaid)}
                    </span>
                  </div>
                  <div className="flex justify-between py-3 bg-red-50 dark:bg-red-950/20 px-3 rounded border-2 border-red-200">
                    <span className="font-bold">{includeOpeningBalance ? 'Closing Balance' : 'Net Balance'}:</span>
                    <span className="text-2xl font-bold text-red-600">
                      {formatCurrency(statement.closingBalance)}
                    </span>
                  </div>
                </div>

                {/* Daily Entry Details */}
                <div className="border-t pt-4 space-y-2">
                  <h3 className="font-semibold text-sm mb-3">Daily Entries</h3>
                  <div className="max-h-60 overflow-y-auto space-y-1">
                    {statement.entries.map((entry, idx) => {
                      const outstanding = entry.total_amount - (entry.paid_amount || 0);
                      const isOverpaid = outstanding < 0;
                      return (
                        <div key={idx} className="flex justify-between items-center py-2 px-3 bg-muted/30 rounded text-sm">
                          <span className="font-medium">{format(new Date(entry.date), 'dd/MM/yyyy')}</span>
                          <div className="flex gap-3 text-xs">
                            <span>Supplied: {formatCurrency(entry.total_amount)}</span>
                            <span className="text-green-600">Paid: {formatCurrency(entry.paid_amount || 0)}</span>
                            <span className={isOverpaid ? 'text-green-600 font-semibold' : 'text-red-600'}>
                              {isOverpaid ? `Extra: ${formatCurrency(Math.abs(outstanding))}` : `Due: ${formatCurrency(outstanding)}`}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="border-t pt-4">
                  <p className="text-xs text-center text-muted-foreground">
                    Shop: Nuzvid, Eluru District | Phone: 8008609714
                  </p>
                </div>
              </div>

              <div className="flex gap-3">
                <Button variant="outline" onClick={handleShare} className="flex-1">
                  <Share2 className="h-4 w-4 mr-2" />
                  Share WhatsApp
                </Button>
                <Button variant="outline" onClick={handleDownload} className="flex-1">
                  <Download className="h-4 w-4 mr-2" />
                  Download CSV
                </Button>
              </div>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}