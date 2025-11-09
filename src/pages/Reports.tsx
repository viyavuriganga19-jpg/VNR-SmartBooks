import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { format, startOfMonth, endOfMonth, subMonths } from "date-fns";
import { Calendar, Download } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, LineChart, Line } from "recharts";

interface Entry {
  supplier_name: string;
  date: string;
  total_amount: number;
  paid_amount: number;
}

export default function Reports() {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [selectedMonth, setSelectedMonth] = useState(new Date());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchReports();
  }, [selectedMonth]);

  const fetchReports = async () => {
    setLoading(true);
    const monthStart = format(startOfMonth(selectedMonth), 'yyyy-MM-dd');
    const monthEnd = format(endOfMonth(selectedMonth), 'yyyy-MM-dd');

    const { data } = await supabase
      .from('supplier_entries')
      .select('supplier_name, date, total_amount, paid_amount')
      .gte('date', monthStart)
      .lte('date', monthEnd)
      .order('date', { ascending: true });

    setEntries(data || []);
    setLoading(false);
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
  };

  // Group by supplier
  const supplierTotals: Record<string, { total: number; paid: number; outstanding: number }> = {};
  entries.forEach(entry => {
    if (!supplierTotals[entry.supplier_name]) {
      supplierTotals[entry.supplier_name] = { total: 0, paid: 0, outstanding: 0 };
    }
    supplierTotals[entry.supplier_name].total += Number(entry.total_amount);
    supplierTotals[entry.supplier_name].paid += Number(entry.paid_amount);
    supplierTotals[entry.supplier_name].outstanding += Number(entry.total_amount) - Number(entry.paid_amount);
  });

  const supplierChartData = Object.entries(supplierTotals).map(([name, amounts]) => ({
    supplier: name,
    total: amounts.total,
    paid: amounts.paid,
    outstanding: amounts.outstanding,
  }));

  // Group by date for trend
  const dailyTotals: Record<string, { total: number; paid: number }> = {};
  entries.forEach(entry => {
    if (!dailyTotals[entry.date]) {
      dailyTotals[entry.date] = { total: 0, paid: 0 };
    }
    dailyTotals[entry.date].total += Number(entry.total_amount);
    dailyTotals[entry.date].paid += Number(entry.paid_amount);
  });

  const trendChartData = Object.entries(dailyTotals).map(([date, amounts]) => ({
    date: format(new Date(date), 'MMM d'),
    total: amounts.total,
    paid: amounts.paid,
    outstanding: amounts.total - amounts.paid,
  }));

  const totalExpense = Object.values(supplierTotals).reduce((sum, s) => sum + s.total, 0);
  const totalPaid = Object.values(supplierTotals).reduce((sum, s) => sum + s.paid, 0);
  const totalOutstanding = Object.values(supplierTotals).reduce((sum, s) => sum + s.outstanding, 0);

  const handlePreviousMonth = () => {
    setSelectedMonth(prev => subMonths(prev, 1));
  };

  const handleNextMonth = () => {
    setSelectedMonth(prev => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  };

  const handleExport = () => {
    const csv = [
      ['Supplier', 'Date', 'Total Amount', 'Paid Amount', 'Outstanding'].join(','),
      ...entries.map(e => [
        e.supplier_name,
        e.date,
        e.total_amount,
        e.paid_amount,
        Number(e.total_amount) - Number(e.paid_amount)
      ].join(','))
    ].join('\n');

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vnr-smartbook-${format(selectedMonth, 'yyyy-MM')}.csv`;
    a.click();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading reports...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background p-6 animate-fade-in">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold mb-2">Reports</h1>
            <p className="text-muted-foreground">Analyze your expenses</p>
          </div>
          <Button onClick={handleExport} variant="outline" size="lg">
            <Download className="h-4 w-4 mr-2" />
            Export CSV
          </Button>
        </div>

        {/* Month Selector */}
        <Card className="shadow-soft">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <Button variant="outline" onClick={handlePreviousMonth}>
                Previous
              </Button>
              <div className="flex items-center gap-2">
                <Calendar className="h-5 w-5 text-primary" />
                <span className="text-xl font-semibold">{format(selectedMonth, 'MMMM yyyy')}</span>
              </div>
              <Button variant="outline" onClick={handleNextMonth}>
                Next
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Summary Cards */}
        <div className="grid gap-4 md:grid-cols-3">
          <Card className="shadow-soft bg-blue-50 dark:bg-blue-950 border-blue-200">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-blue-700 dark:text-blue-300">Total Amount</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-blue-900 dark:text-blue-100">{formatCurrency(totalExpense)}</div>
            </CardContent>
          </Card>

          <Card className="shadow-soft bg-green-50 dark:bg-green-950 border-green-200">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-green-700 dark:text-green-300">Total Paid</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-900 dark:text-green-100">{formatCurrency(totalPaid)}</div>
            </CardContent>
          </Card>

          <Card className="shadow-soft bg-red-50 dark:bg-red-950 border-red-200">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-red-700 dark:text-red-300">Total Outstanding</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-red-900 dark:text-red-100">{formatCurrency(totalOutstanding)}</div>
            </CardContent>
          </Card>
        </div>

        {/* Supplier Comparison */}
        <Card className="shadow-soft">
          <CardHeader>
            <CardTitle>Total vs Paid vs Outstanding by Supplier</CardTitle>
            <CardDescription>Complete breakdown of accounts for each supplier</CardDescription>
          </CardHeader>
          <CardContent>
            {supplierChartData.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">No data for this month</p>
            ) : (
              <ResponsiveContainer width="100%" height={350}>
                <BarChart data={supplierChartData}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis dataKey="supplier" className="text-xs" />
                  <YAxis className="text-xs" />
                  <Tooltip 
                    formatter={(value: number) => formatCurrency(value)}
                    contentStyle={{ 
                      backgroundColor: 'hsl(var(--card))',
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '8px'
                    }}
                  />
                  <Legend />
                  <Bar dataKey="total" fill="#3b82f6" radius={[4, 4, 0, 0]} name="Total (₹)" />
                  <Bar dataKey="paid" fill="#22c55e" radius={[4, 4, 0, 0]} name="Paid (₹)" />
                  <Bar dataKey="outstanding" fill="#ef4444" radius={[4, 4, 0, 0]} name="Outstanding (₹)" />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Daily Trend */}
        <Card className="shadow-soft">
          <CardHeader>
            <CardTitle>Daily Total vs Paid vs Outstanding Trend</CardTitle>
            <CardDescription>Track daily payment patterns throughout the month</CardDescription>
          </CardHeader>
          <CardContent>
            {trendChartData.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">No data for this month</p>
            ) : (
              <ResponsiveContainer width="100%" height={350}>
                <LineChart data={trendChartData}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis dataKey="date" className="text-xs" />
                  <YAxis className="text-xs" />
                  <Tooltip 
                    formatter={(value: number) => formatCurrency(value)}
                    contentStyle={{ 
                      backgroundColor: 'hsl(var(--card))',
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '8px'
                    }}
                  />
                  <Legend />
                  <Line 
                    type="monotone" 
                    dataKey="total" 
                    stroke="#3b82f6" 
                    strokeWidth={2}
                    name="Total (₹)"
                  />
                  <Line 
                    type="monotone" 
                    dataKey="paid" 
                    stroke="#22c55e" 
                    strokeWidth={2}
                    name="Paid (₹)"
                  />
                  <Line 
                    type="monotone" 
                    dataKey="outstanding" 
                    stroke="#ef4444" 
                    strokeWidth={2}
                    name="Outstanding (₹)"
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Supplier Breakdown Table */}
        <Card className="shadow-soft">
          <CardHeader>
            <CardTitle>Supplier Breakdown</CardTitle>
            <CardDescription>Detailed view of Total, Paid, and Outstanding per supplier</CardDescription>
          </CardHeader>
          <CardContent>
            {supplierChartData.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">No data for this month</p>
            ) : (
              <div className="space-y-3">
                {supplierChartData.map((item) => (
                  <div key={item.supplier} className="p-4 rounded-lg border bg-card">
                    <div className="font-semibold text-lg mb-3">{item.supplier}</div>
                    <div className="grid grid-cols-3 gap-4">
                      <div>
                        <p className="text-xs text-muted-foreground mb-1">Total Amount</p>
                        <p className="text-lg font-bold text-blue-600">{formatCurrency(item.total)}</p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground mb-1">Paid Amount</p>
                        <p className="text-lg font-bold text-green-600">{formatCurrency(item.paid)}</p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground mb-1">Outstanding</p>
                        <p className="text-lg font-bold text-red-600">{formatCurrency(item.outstanding)}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
