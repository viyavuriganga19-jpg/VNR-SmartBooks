import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { format, startOfDay, startOfWeek, startOfMonth } from "date-fns";
import { IndianRupee, TrendingUp, Calendar, FileText, AlertCircle } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, PieChart, Pie, Cell } from "recharts";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";

interface Entry {
  id: string;
  supplier_name: string;
  date: string;
  time: string;
  total_amount: number;
  paid_amount: number;
  receipt_id: string;
  payment_completed?: boolean;
}

interface SupplierBalance {
  name: string;
  supplied: number;
  paid: number;
  outstanding: number;
  color: string;
}

const COLORS = ['hsl(var(--supplier-yr))', 'hsl(var(--supplier-vzd))', 'hsl(var(--supplier-seenu))', 'hsl(142, 70%, 45%)', 'hsl(280, 70%, 55%)'];

export default function Dashboard() {
  const navigate = useNavigate();
  const [todayTotal, setTodayTotal] = useState(0);
  const [todayPaid, setTodayPaid] = useState(0);
  const [weekTotal, setWeekTotal] = useState(0);
  const [weekPaid, setWeekPaid] = useState(0);
  const [monthTotal, setMonthTotal] = useState(0);
  const [monthPaid, setMonthPaid] = useState(0);
  const [recentEntries, setRecentEntries] = useState<Entry[]>([]);
  const [chartData, setChartData] = useState<any[]>([]);
  const [supplierBalances, setSupplierBalances] = useState<SupplierBalance[]>([]);
  const [totalOutstanding, setTotalOutstanding] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    setLoading(true);
    const today = format(new Date(), 'yyyy-MM-dd');
    const weekStart = format(startOfWeek(new Date()), 'yyyy-MM-dd');
    const monthStart = format(startOfMonth(new Date()), 'yyyy-MM-dd');

    // Fetch today's total
    const { data: todayData } = await supabase
      .from('supplier_entries')
      .select('total_amount, paid_amount')
      .eq('date', today)
      .eq('archived', false);
    
    const todaySum = todayData?.reduce((sum, entry) => sum + Number(entry.total_amount), 0) || 0;
    const todayPaidSum = todayData?.reduce((sum, entry) => sum + Number(entry.paid_amount || 0), 0) || 0;
    setTodayTotal(todaySum);
    setTodayPaid(todayPaidSum);

    // Fetch week total
    const { data: weekData } = await supabase
      .from('supplier_entries')
      .select('total_amount, paid_amount')
      .eq('archived', false)
      .gte('date', weekStart);
    
    const weekSum = weekData?.reduce((sum, entry) => sum + Number(entry.total_amount), 0) || 0;
    const weekPaidSum = weekData?.reduce((sum, entry) => sum + Number(entry.paid_amount || 0), 0) || 0;
    setWeekTotal(weekSum);
    setWeekPaid(weekPaidSum);

    // Fetch month total
    const { data: monthData } = await supabase
      .from('supplier_entries')
      .select('total_amount, paid_amount')
      .eq('archived', false)
      .gte('date', monthStart);
    
    const monthSum = monthData?.reduce((sum, entry) => sum + Number(entry.total_amount), 0) || 0;
    const monthPaidSum = monthData?.reduce((sum, entry) => sum + Number(entry.paid_amount || 0), 0) || 0;
    setMonthTotal(monthSum);
    setMonthPaid(monthPaidSum);

    // Fetch recent entries
    const { data: entries } = await supabase
      .from('supplier_entries')
      .select('*')
      .eq('archived', false)
      .order('created_at', { ascending: false })
      .limit(10);
    
    setRecentEntries(entries || []);

    // Fetch supplier balances
    const { data: suppliers } = await supabase
      .from('supplier_settings')
      .select('supplier_name, opening_balance');

    const { data: allEntries } = await supabase
      .from('supplier_entries')
      .select('supplier_name, total_amount, paid_amount')
      .eq('archived', false);

    const supplierTotals: Record<string, { supplied: number; paid: number }> = {};
    allEntries?.forEach(entry => {
      if (!supplierTotals[entry.supplier_name]) {
        supplierTotals[entry.supplier_name] = { supplied: 0, paid: 0 };
      }
      supplierTotals[entry.supplier_name].supplied += Number(entry.total_amount);
      supplierTotals[entry.supplier_name].paid += Number(entry.paid_amount || 0);
    });

    const balances: SupplierBalance[] = suppliers?.map((s, idx) => {
      const totals = supplierTotals[s.supplier_name] || { supplied: 0, paid: 0 };
      const opening = Number(s.opening_balance || 0);
      const outstanding = opening + totals.supplied - totals.paid;
      return {
        name: s.supplier_name,
        supplied: totals.supplied,
        paid: totals.paid,
        outstanding,
        color: COLORS[idx % COLORS.length]
      };
    }) || [];

    setSupplierBalances(balances);
    setTotalOutstanding(balances.reduce((sum, b) => sum + b.outstanding, 0));

    const chartDataArray = Object.entries(supplierTotals).map(([name, totals]) => ({
      supplier: name,
      supplied: totals.supplied,
      paid: totals.paid,
      outstanding: totals.supplied - totals.paid
    }));
    
    setChartData(chartDataArray);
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

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background p-6 animate-fade-in">
      <div className="max-w-7xl mx-auto space-y-6">
        <div>
          <h1 className="text-3xl font-bold mb-2">VNR Smart-Book Dashboard</h1>
          <p className="text-muted-foreground">Wholesale Vegetable Account Management • Nuzvid, Eluru District</p>
        </div>

        {/* Total Outstanding Alert */}
        {totalOutstanding > 0 && (
          <Card className="shadow-soft border-2 border-red-200 dark:border-red-900">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <AlertCircle className="h-4 w-4 text-red-600" />
                Total Outstanding Balance
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-red-600">{formatCurrency(totalOutstanding)}</div>
              <p className="text-xs text-muted-foreground mt-1">
                Across all suppliers
              </p>
            </CardContent>
          </Card>
        )}

        {/* Stats Cards */}
        <div className="grid gap-4 md:grid-cols-3">
          <Card className="shadow-soft hover:shadow-medium transition-shadow">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Today</CardTitle>
              <Calendar className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-primary">{formatCurrency(todayTotal)}</div>
              <div className="flex items-center justify-between mt-2 text-xs">
                <span className="text-green-600">Paid: {formatCurrency(todayPaid)}</span>
                <span className="text-red-600">Due: {formatCurrency(todayTotal - todayPaid)}</span>
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {format(new Date(), 'EEEE, MMM d')}
              </p>
            </CardContent>
          </Card>

          <Card className="shadow-soft hover:shadow-medium transition-shadow">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">This Week</CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-primary">{formatCurrency(weekTotal)}</div>
              <div className="flex items-center justify-between mt-2 text-xs">
                <span className="text-green-600">Paid: {formatCurrency(weekPaid)}</span>
                <span className="text-red-600">Due: {formatCurrency(weekTotal - weekPaid)}</span>
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Last 7 days
              </p>
            </CardContent>
          </Card>

          <Card className="shadow-soft hover:shadow-medium transition-shadow">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">This Month</CardTitle>
              <IndianRupee className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-primary">{formatCurrency(monthTotal)}</div>
              <div className="flex items-center justify-between mt-2 text-xs">
                <span className="text-green-600">Paid: {formatCurrency(monthPaid)}</span>
                <span className="text-red-600">Due: {formatCurrency(monthTotal - monthPaid)}</span>
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {format(new Date(), 'MMMM yyyy')}
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Supplier Balances */}
        <div className="grid gap-4 md:grid-cols-2">
          <Card className="shadow-soft">
            <CardHeader>
              <CardTitle>Outstanding by Supplier</CardTitle>
              <CardDescription>Current balance for each supplier</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {supplierBalances.map((supplier) => (
                  <div 
                    key={supplier.name}
                    className="flex items-center justify-between p-3 rounded-lg border bg-card hover:bg-accent/50 transition-colors cursor-pointer"
                    onClick={() => navigate(`/supplier/${supplier.name.toLowerCase().replace(/\s+/g, '-')}`)}
                  >
                    <div className="flex items-center gap-3">
                      <div className="h-8 w-8 rounded-full flex items-center justify-center" style={{ backgroundColor: supplier.color }}>
                        <span className="text-white text-sm font-bold">{supplier.name[0]}</span>
                      </div>
                      <div>
                        <p className="font-medium">{supplier.name}</p>
                        <p className="text-xs text-muted-foreground">
                          Supplied: {formatCurrency(supplier.supplied)} | Paid: {formatCurrency(supplier.paid)}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className={`text-lg font-bold ${supplier.outstanding > 0 ? 'text-red-600' : 'text-green-600'}`}>
                        {formatCurrency(Math.abs(supplier.outstanding))}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {supplier.outstanding > 0 ? 'Outstanding' : 'Overpaid'}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card className="shadow-soft">
            <CardHeader>
              <CardTitle>Payment Distribution</CardTitle>
              <CardDescription>Outstanding balance breakdown</CardDescription>
            </CardHeader>
            <CardContent className="flex items-center justify-center" style={{ minHeight: '300px' }}>
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={supplierBalances.filter(s => s.outstanding > 0)}
                    dataKey="outstanding"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={100}
                    label={(entry) => `${entry.name}: ${formatCurrency(entry.outstanding)}`}
                  >
                    {supplierBalances.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value: number) => formatCurrency(value)} />
                </PieChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>

        {/* Chart */}
        <Card className="shadow-soft">
          <CardHeader>
            <CardTitle>Supplier Payment Analysis</CardTitle>
            <CardDescription>Supplied vs Paid amounts for active suppliers</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={350}>
              <BarChart data={chartData}>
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
                <Bar dataKey="supplied" fill="hsl(var(--primary))" radius={[8, 8, 0, 0]} name="Supplied (₹)" />
                <Bar dataKey="paid" fill="hsl(142, 70%, 45%)" radius={[8, 8, 0, 0]} name="Paid (₹)" />
                <Bar dataKey="outstanding" fill="hsl(0, 70%, 50%)" radius={[8, 8, 0, 0]} name="Outstanding (₹)" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Recent Entries */}
        <Card className="shadow-soft">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Recent Entries
            </CardTitle>
            <CardDescription>Last 10 receipts generated</CardDescription>
          </CardHeader>
          <CardContent>
            {recentEntries.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">No entries yet. Start adding expenses!</p>
            ) : (
              <div className="space-y-3">
                {recentEntries.map((entry) => {
                  const outstanding = entry.total_amount - (entry.paid_amount || 0);
                  return (
                    <div 
                      key={entry.id} 
                      className="flex items-center justify-between p-4 rounded-lg border bg-card hover:bg-accent/50 transition-colors cursor-pointer"
                      onClick={() => navigate(`/supplier/${entry.supplier_name.toLowerCase().replace(/\s+/g, '-')}`)}
                    >
                      <div className="flex items-center gap-4">
                        <div className={`h-10 w-10 rounded-full flex items-center justify-center ${
                          entry.payment_completed ? 'bg-green-100 dark:bg-green-950' : 'bg-primary/10'
                        }`}>
                          <IndianRupee className={`h-5 w-5 ${entry.payment_completed ? 'text-green-600' : 'text-primary'}`} />
                        </div>
                        <div>
                          <p className="font-medium flex items-center gap-2">
                            {entry.supplier_name}
                            {entry.payment_completed && <span className="text-xs bg-green-100 dark:bg-green-950 text-green-600 px-2 py-0.5 rounded">Paid</span>}
                          </p>
                          <p className="text-sm text-muted-foreground">
                            {format(new Date(entry.date), 'MMM d, yyyy')} • {entry.time}
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-lg font-bold text-primary">{formatCurrency(Number(entry.total_amount))}</p>
                        <p className="text-xs text-green-600">Paid: {formatCurrency(entry.paid_amount || 0)}</p>
                        <p className={`text-xs font-semibold ${outstanding < 0 ? 'text-green-600' : 'text-red-600'}`}>
                          {outstanding < 0 ? `Extra: ${formatCurrency(Math.abs(outstanding))}` : `Due: ${formatCurrency(outstanding)}`}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
