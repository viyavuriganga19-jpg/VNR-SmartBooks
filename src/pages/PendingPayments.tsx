import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Bell, AlertCircle } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export default function PendingPayments() {
  const [pendingEntries, setPendingEntries] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchPendingPayments();
  }, []);

  const fetchPendingPayments = async () => {
    const { data, error } = await supabase
      .from("supplier_entries")
      .select("*")
      .order("date", { ascending: false });

    if (error) {
      toast.error("Failed to fetch pending payments");
      console.error(error);
    } else {
      const pending = (data || []).filter(
        (entry) => (entry.total_amount || 0) - (entry.paid_amount || 0) > 0
      );
      setPendingEntries(pending);
    }
    setLoading(false);
  };

  const totalOutstanding = pendingEntries.reduce(
    (sum, entry) => sum + ((entry.total_amount || 0) - (entry.paid_amount || 0)),
    0
  );

  const supplierOutstanding: { [key: string]: number } = {};
  pendingEntries.forEach((entry) => {
    const outstanding = (entry.total_amount || 0) - (entry.paid_amount || 0);
    if (!supplierOutstanding[entry.supplier_name]) {
      supplierOutstanding[entry.supplier_name] = 0;
    }
    supplierOutstanding[entry.supplier_name] += outstanding;
  });

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-muted/20">
      <header className="sticky top-0 z-10 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="flex h-16 items-center gap-4 px-6">
          <SidebarTrigger />
          <div className="flex items-center gap-2">
            <Bell className="h-5 w-5 text-primary" />
            <h1 className="text-xl font-semibold">Pending Payments</h1>
          </div>
        </div>
      </header>

      <main className="container mx-auto p-6 space-y-6">
        {/* Alert for high outstanding */}
        {totalOutstanding > 10000 && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>High Outstanding Amount!</AlertTitle>
            <AlertDescription>
              Total outstanding amount is ₹{totalOutstanding.toFixed(2)}. Please follow up with suppliers.
            </AlertDescription>
          </Alert>
        )}

        {/* Summary Card */}
        <Card className="bg-gradient-to-br from-red-50 to-red-100 dark:from-red-950 dark:to-red-900 border-red-200">
          <CardHeader>
            <CardTitle className="text-red-700 dark:text-red-300">Total Outstanding</CardTitle>
            <CardDescription className="text-red-600 dark:text-red-400">
              Total amount pending across all suppliers
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-4xl font-bold text-red-900 dark:text-red-100">
              ₹{totalOutstanding.toFixed(2)}
            </div>
          </CardContent>
        </Card>

        {/* Supplier Summary */}
        <Card>
          <CardHeader>
            <CardTitle>Outstanding by Supplier</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-3">
              {Object.entries(supplierOutstanding).map(([supplier, amount]) => (
                <Card key={supplier} className="border-2">
                  <CardContent className="pt-6">
                    <div className="text-sm font-medium text-muted-foreground">{supplier}</div>
                    <div className="text-2xl font-bold text-red-600">₹{amount.toFixed(2)}</div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Detailed List */}
        <Card>
          <CardHeader>
            <CardTitle>Pending Payment Details</CardTitle>
            <CardDescription>All entries with outstanding amounts</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {loading ? (
                <p className="text-center text-muted-foreground">Loading...</p>
              ) : pendingEntries.length === 0 ? (
                <div className="text-center py-8">
                  <p className="text-muted-foreground text-lg">🎉 No pending payments!</p>
                  <p className="text-sm text-muted-foreground">All suppliers are fully paid</p>
                </div>
              ) : (
                pendingEntries.map((entry) => {
                  const outstanding = (entry.total_amount || 0) - (entry.paid_amount || 0);
                  return (
                    <div key={entry.id} className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/50 transition-colors">
                      <div className="flex-1">
                        <div className="font-semibold">{entry.supplier_name}</div>
                        <div className="text-sm text-muted-foreground">
                          {format(new Date(entry.date), 'MMMM d, yyyy')} • {entry.time}
                        </div>
                        {entry.notes && (
                          <div className="text-xs text-muted-foreground mt-1">{entry.notes}</div>
                        )}
                      </div>
                      <div className="text-right space-y-1">
                        <div className="text-sm text-muted-foreground">
                          Total: ₹{entry.total_amount.toFixed(2)}
                        </div>
                        <div className="text-sm text-green-600">
                          Paid: ₹{(entry.paid_amount || 0).toFixed(2)}
                        </div>
                        <Badge variant="destructive" className="text-base font-bold">
                          Due: ₹{outstanding.toFixed(2)}
                        </Badge>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
