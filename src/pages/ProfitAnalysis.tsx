import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { TrendingUp, DollarSign } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";

export default function ProfitAnalysis() {
  const [entries, setEntries] = useState<any[]>([]);
  const [sellingPrices, setSellingPrices] = useState<{ [key: string]: string }>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchEntries();
  }, []);

  const fetchEntries = async () => {
    const { data, error } = await supabase
      .from("supplier_entries")
      .select("*")
      .order("date", { ascending: false })
      .limit(30);

    if (error) {
      toast.error("Failed to fetch entries");
      console.error(error);
    } else {
      setEntries(data || []);
    }
    setLoading(false);
  };

  const calculateProfit = (entry: any) => {
    const sellingPrice = parseFloat(sellingPrices[entry.id] || "0");
    const costPrice = entry.total_amount || 0;
    return sellingPrice - costPrice;
  };

  const totalCost = entries.reduce((sum, entry) => sum + (entry.total_amount || 0), 0);
  const totalSelling = entries.reduce((sum, entry) => {
    const selling = parseFloat(sellingPrices[entry.id] || "0");
    return sum + selling;
  }, 0);
  const totalProfit = totalSelling - totalCost;
  const profitMargin = totalCost > 0 ? ((totalProfit / totalCost) * 100).toFixed(2) : "0";

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-muted/20">
      <header className="sticky top-0 z-10 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="flex h-16 items-center gap-4 px-6">
          <SidebarTrigger />
          <div className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-primary" />
            <h1 className="text-xl font-semibold">Profit Analysis</h1>
          </div>
        </div>
      </header>

      <main className="container mx-auto p-6 space-y-6">
        {/* Summary Cards */}
        <div className="grid gap-4 md:grid-cols-4">
          <Card className="bg-gradient-to-br from-blue-50 to-blue-100 dark:from-blue-950 dark:to-blue-900 border-blue-200">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-blue-700 dark:text-blue-300">Total Cost</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-blue-900 dark:text-blue-100">₹{totalCost.toFixed(2)}</div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-green-50 to-green-100 dark:from-green-950 dark:to-green-900 border-green-200">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-green-700 dark:text-green-300">Total Selling</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-900 dark:text-green-100">₹{totalSelling.toFixed(2)}</div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-purple-50 to-purple-100 dark:from-purple-950 dark:to-purple-900 border-purple-200">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-purple-700 dark:text-purple-300">Total Profit</CardTitle>
            </CardHeader>
            <CardContent>
              <div className={`text-2xl font-bold ${totalProfit >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                ₹{totalProfit.toFixed(2)}
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-orange-50 to-orange-100 dark:from-orange-950 dark:to-orange-900 border-orange-200">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-orange-700 dark:text-orange-300">Profit Margin</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-orange-900 dark:text-orange-100">{profitMargin}%</div>
            </CardContent>
          </Card>
        </div>

        {/* Entries Table */}
        <Card>
          <CardHeader>
            <CardTitle>Enter Selling Prices</CardTitle>
            <CardDescription>Add selling prices to calculate profit for each entry</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {loading ? (
                <p className="text-center text-muted-foreground">Loading entries...</p>
              ) : entries.length === 0 ? (
                <p className="text-center text-muted-foreground">No entries found</p>
              ) : (
                entries.map((entry) => {
                  const profit = calculateProfit(entry);
                  return (
                    <div key={entry.id} className="flex items-center gap-4 p-4 border rounded-lg">
                      <div className="flex-1">
                        <div className="font-semibold">{entry.supplier_name}</div>
                        <div className="text-sm text-muted-foreground">
                          {format(new Date(entry.date), 'MMM d, yyyy')} • Cost: ₹{entry.total_amount.toFixed(2)}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Label htmlFor={`selling-${entry.id}`} className="text-sm">Selling:</Label>
                        <Input
                          id={`selling-${entry.id}`}
                          type="number"
                          placeholder="0.00"
                          value={sellingPrices[entry.id] || ""}
                          onChange={(e) => setSellingPrices({ ...sellingPrices, [entry.id]: e.target.value })}
                          className="w-32"
                        />
                      </div>
                      {sellingPrices[entry.id] && (
                        <div className={`font-semibold min-w-[100px] text-right ${profit >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                          {profit >= 0 ? '+' : ''}₹{profit.toFixed(2)}
                        </div>
                      )}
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
