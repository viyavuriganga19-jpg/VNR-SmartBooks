import { useState, useEffect } from "react";
import { useParams } from "react-router-dom";
import { format, startOfMonth, endOfMonth, eachDayOfInterval, startOfWeek, endOfWeek, parseISO } from "date-fns";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { Settings, FileText, Calendar as CalendarIcon, List, TrendingUp, Archive, Check, Trash2, Edit } from "lucide-react";
import { EntryDialog } from "@/components/EntryDialog";
import { ReceiptDialog } from "@/components/ReceiptDialog";
import { OpeningBalanceDialog } from "@/components/OpeningBalanceDialog";
import { SupplierStatement } from "@/components/SupplierStatement";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { toast } from "sonner";

interface Entry {
  id: string;
  supplier_name: string;
  date: string;
  time: string;
  total_amount: number;
  paid_amount: number;
  notes: string | null;
  receipt_id: string;
  payment_completed?: boolean;
  archived?: boolean;
}

export default function SupplierPage() {
  const { supplierId } = useParams<{ supplierId: string }>();
  const [supplierName, setSupplierName] = useState("");
  const supplierColor = "hsl(var(--primary))";

  const [entries, setEntries] = useState<Record<string, Entry>>({});
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [showEntryDialog, setShowEntryDialog] = useState(false);
  const [showReceiptDialog, setShowReceiptDialog] = useState(false);
  const [showOpeningBalanceDialog, setShowOpeningBalanceDialog] = useState(false);
  const [showStatementDialog, setShowStatementDialog] = useState(false);
  const [currentEntry, setCurrentEntry] = useState<Entry | null>(null);
  const [loading, setLoading] = useState(true);
  const [runningBalance, setRunningBalance] = useState(0);
  const [viewMode, setViewMode] = useState<'calendar' | 'list' | 'weekly'>('calendar');
  const [selectedMonth, setSelectedMonth] = useState<string>(format(new Date(), 'yyyy-MM'));
  const [allEntries, setAllEntries] = useState<Entry[]>([]);
  const [showArchiveDialog, setShowArchiveDialog] = useState(false);
  const [archiveBeforeDate, setArchiveBeforeDate] = useState<Date | null>(null);
  const [editingEntry, setEditingEntry] = useState<Entry | null>(null);

  // Fetch supplier name from database
  useEffect(() => {
    const fetchSupplierName = async () => {
      if (!supplierId) return;
      
      const { data } = await supabase
        .from('supplier_settings')
        .select('supplier_name')
        .ilike('supplier_name', supplierId.replace(/-/g, ' '))
        .maybeSingle();

      if (data) {
        setSupplierName(data.supplier_name);
      }
    };

    fetchSupplierName();
  }, [supplierId]);

  const today = new Date();
  const monthStart = startOfMonth(today);
  const monthEnd = endOfMonth(today);
  const daysInMonth = eachDayOfInterval({ start: monthStart, end: monthEnd });

  useEffect(() => {
    fetchEntries();
  }, [supplierName, selectedMonth, viewMode]);

  const fetchEntries = async () => {
    if (!supplierName) return;
    
    setLoading(true);
    
    // Fetch opening balance
    const { data: settingsData } = await supabase
      .from('supplier_settings')
      .select('opening_balance')
      .eq('supplier_name', supplierName)
      .single();

    // Fetch all entries for this supplier (excluding archived)
    const { data: allEntriesData } = await supabase
      .from('supplier_entries')
      .select('*')
      .eq('supplier_name', supplierName)
      .eq('archived', false)
      .order('date', { ascending: true });

    setAllEntries(allEntriesData || []);

    // Calculate running balance
    const openingBalance = settingsData?.opening_balance || 0;
    const totalSupplied = allEntriesData?.reduce((sum, entry) => sum + Number(entry.total_amount), 0) || 0;
    const totalPaid = allEntriesData?.reduce((sum, entry) => sum + Number(entry.paid_amount || 0), 0) || 0;
    setRunningBalance(openingBalance + totalSupplied - totalPaid);

    // Fetch entries for selected month
    const monthDate = parseISO(selectedMonth + '-01');
    const monthStartDate = startOfMonth(monthDate);
    const monthEndDate = endOfMonth(monthDate);

    const { data } = await supabase
      .from('supplier_entries')
      .select('*')
      .eq('supplier_name', supplierName)
      .eq('archived', false)
      .gte('date', format(monthStartDate, 'yyyy-MM-dd'))
      .lte('date', format(monthEndDate, 'yyyy-MM-dd'));

    const entriesMap: Record<string, Entry> = {};
    data?.forEach(entry => {
      entriesMap[entry.date] = entry;
    });
    setEntries(entriesMap);
    setLoading(false);
  };

  const handleDateClick = (date: Date) => {
    const dateString = format(date, 'yyyy-MM-dd');
    const existingEntry = entries[dateString];
    
    if (existingEntry) {
      setCurrentEntry(existingEntry);
      setShowReceiptDialog(true);
    } else {
      setSelectedDate(date);
      setShowEntryDialog(true);
    }
  };

  const handleEntrySaved = (entry: Entry) => {
    setEntries(prev => ({
      ...prev,
      [entry.date]: entry
    }));
    setShowEntryDialog(false);
    setEditingEntry(null);
    setCurrentEntry(entry);
    setShowReceiptDialog(true);
    fetchEntries(); // Refresh to update balance
  };

  const handleEditEntry = (entry: Entry) => {
    setEditingEntry(entry);
    setSelectedDate(new Date(entry.date));
    setShowReceiptDialog(false);
    setShowEntryDialog(true);
  };

  const handleArchiveOldEntries = async () => {
    if (!archiveBeforeDate) return;

    const dateString = format(archiveBeforeDate, 'yyyy-MM-dd');
    
    const { error } = await supabase
      .from('supplier_entries')
      .update({ archived: true })
      .eq('supplier_name', supplierName)
      .lt('date', dateString);

    if (error) {
      toast.error("Failed to archive entries");
      console.error(error);
    } else {
      // Update supplier settings with archive date
      await supabase
        .from('supplier_settings')
        .update({ archive_before_date: dateString })
        .eq('supplier_name', supplierName);

      toast.success("Old entries archived successfully!");
      setShowArchiveDialog(false);
      fetchEntries();
    }
  };

  const handleEntryDeleted = () => {
    fetchEntries(); // Refresh entries and balance
  };

  const handleDeleteEntry = async (entryId: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    
    if (!confirm("Are you sure you want to delete this entry?")) return;

    const { error } = await supabase
      .from('supplier_entries')
      .delete()
      .eq('id', entryId);

    if (error) {
      toast.error("Failed to delete entry");
      console.error(error);
    } else {
      toast.success("Entry deleted successfully");
      fetchEntries();
    }
  };

  const handleEditEntryDirect = (entry: Entry, e?: React.MouseEvent) => {
    e?.stopPropagation();
    handleEditEntry(entry);
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
  };

  // Group entries by week
  const getWeeklySummary = () => {
    const monthDate = parseISO(selectedMonth + '-01');
    const monthStartDate = startOfMonth(monthDate);
    const monthEndDate = endOfMonth(monthDate);

    const monthEntries = allEntries.filter(entry => {
      const entryDate = parseISO(entry.date);
      return entryDate >= monthStartDate && entryDate <= monthEndDate;
    });

    const weekMap = new Map<string, { supplied: number; paid: number; entries: Entry[] }>();
    
    monthEntries.forEach(entry => {
      const entryDate = parseISO(entry.date);
      const weekStart = startOfWeek(entryDate, { weekStartsOn: 1 }); // Monday
      const weekEnd = endOfWeek(entryDate, { weekStartsOn: 1 });
      const weekKey = `${format(weekStart, 'dd MMM')} - ${format(weekEnd, 'dd MMM yyyy')}`;
      
      if (!weekMap.has(weekKey)) {
        weekMap.set(weekKey, { supplied: 0, paid: 0, entries: [] });
      }
      
      const week = weekMap.get(weekKey)!;
      week.supplied += Number(entry.total_amount);
      week.paid += Number(entry.paid_amount || 0);
      week.entries.push(entry);
    });

    return Array.from(weekMap.entries()).map(([weekRange, data]) => ({
      weekRange,
      ...data,
      outstanding: data.supplied - data.paid
    }));
  };

  const getMonthEntries = () => {
    const monthDate = parseISO(selectedMonth + '-01');
    const monthStartDate = startOfMonth(monthDate);
    const monthEndDate = endOfMonth(monthDate);

    return allEntries.filter(entry => {
      const entryDate = parseISO(entry.date);
      return entryDate >= monthStartDate && entryDate <= monthEndDate;
    }).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  };

  if (!supplierName) {
    return <div className="p-6">Supplier not found</div>;
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading entries...</p>
        </div>
      </div>
    );
  }

  const selectedMonthDate = parseISO(selectedMonth + '-01');
  const selectedMonthStart = startOfMonth(selectedMonthDate);
  const selectedMonthEnd = endOfMonth(selectedMonthDate);
  const selectedDaysInMonth = eachDayOfInterval({ start: selectedMonthStart, end: selectedMonthEnd });

  return (
    <div className="min-h-screen bg-background p-6 animate-fade-in">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 rounded-xl flex items-center justify-center" style={{ backgroundColor: supplierColor }}>
              <span className="text-white text-xl font-bold">{supplierName[0]}</span>
            </div>
            <div>
              <h1 className="text-3xl font-bold">{supplierName}</h1>
              <p className="text-muted-foreground">{format(selectedMonthDate, 'MMMM yyyy')}</p>
            </div>
          </div>
          <div className="flex gap-2 flex-wrap">
            <Button variant="outline" onClick={() => setShowOpeningBalanceDialog(true)}>
              <Settings className="h-4 w-4 mr-2" />
              Opening Balance
            </Button>
            <Button variant="outline" onClick={() => setShowStatementDialog(true)}>
              <FileText className="h-4 w-4 mr-2" />
              Statement
            </Button>
            <Button variant="outline" onClick={() => {
              setArchiveBeforeDate(new Date());
              setShowArchiveDialog(true);
            }}>
              <Archive className="h-4 w-4 mr-2" />
              Start Fresh
            </Button>
          </div>
        </div>

        <Card className="shadow-soft border-2" style={{ borderColor: supplierColor }}>
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-sm text-muted-foreground mb-2">Current Outstanding Balance</p>
              <p className="text-4xl font-bold" style={{ color: supplierColor }}>
                {formatCurrency(runningBalance)}
              </p>
            </div>
          </CardContent>
        </Card>

        {/* View Tabs and Month Selector */}
        <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
          <Tabs value={viewMode} onValueChange={(v) => setViewMode(v as any)} className="w-full sm:w-auto">
            <TabsList>
              <TabsTrigger value="calendar">
                <CalendarIcon className="h-4 w-4 mr-2" />
                Calendar
              </TabsTrigger>
              <TabsTrigger value="list">
                <List className="h-4 w-4 mr-2" />
                List View
              </TabsTrigger>
              <TabsTrigger value="weekly">
                <TrendingUp className="h-4 w-4 mr-2" />
                Weekly Summary
              </TabsTrigger>
            </TabsList>
          </Tabs>
          
          <div className="flex items-center gap-2">
            <Label htmlFor="month-selector" className="text-sm text-muted-foreground">Month:</Label>
            <Input
              id="month-selector"
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="w-40"
            />
          </div>
        </div>

        {/* Calendar View */}
        {viewMode === 'calendar' && (
          <Card className="shadow-soft">
            <CardHeader>
              <CardTitle>Daily Entries</CardTitle>
              <CardDescription>Tap on any date to add or view entries</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-7 gap-2">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
                  <div key={day} className="text-center text-sm font-medium text-muted-foreground p-2">
                    {day}
                  </div>
                ))}
                
                {/* Empty cells for days before month starts */}
                {Array.from({ length: selectedMonthStart.getDay() }).map((_, i) => (
                  <div key={`empty-${i}`} />
                ))}

                {/* Calendar days */}
                {selectedDaysInMonth.map(date => {
                  const dateString = format(date, 'yyyy-MM-dd');
                  const entry = entries[dateString];
                  const isToday = format(date, 'yyyy-MM-dd') === format(today, 'yyyy-MM-dd');

                  return (
                    <div key={dateString} className="relative group">
                      <Button
                        variant="outline"
                        className={`w-full h-auto flex-col items-center justify-center p-3 hover:scale-105 transition-transform relative ${
                          isToday ? 'ring-2 ring-primary' : ''
                        } ${entry?.payment_completed ? 'bg-green-50 dark:bg-green-950/20' : ''}`}
                        onClick={() => handleDateClick(date)}
                      >
                        {entry?.payment_completed && (
                          <Check className="h-3 w-3 text-green-600 absolute top-1 right-1" />
                        )}
                        <span className={`text-lg font-semibold mb-1 ${isToday ? 'text-primary' : ''}`}>
                          {format(date, 'd')}
                        </span>
                        {entry ? (
                          <span className="text-xs font-bold" style={{ color: supplierColor }}>
                            {formatCurrency(Number(entry.total_amount))}
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground">Tap to add</span>
                        )}
                      </Button>
                      {entry && (
                        <div className="absolute inset-0 flex items-center justify-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity bg-background/80 rounded-md">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 hover:bg-primary/10"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleEditEntryDirect(entry, e);
                            }}
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-destructive hover:bg-destructive/10"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteEntry(entry.id, e);
                            }}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        )}

        {/* List View */}
        {viewMode === 'list' && (
          <Card className="shadow-soft">
            <CardHeader>
              <CardTitle>Entries for {format(selectedMonthDate, 'MMMM yyyy')}</CardTitle>
              <CardDescription>Click on any entry to view details</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {getMonthEntries().length === 0 ? (
                  <p className="text-center text-muted-foreground py-8">No entries for this month</p>
                ) : (
                  getMonthEntries().map(entry => {
                    const outstanding = entry.total_amount - (entry.paid_amount || 0);
                    const isOverpaid = outstanding < 0;
                    return (
                      <div key={entry.id} className="relative group">
                        <Button
                          variant="outline"
                          className={`w-full justify-between p-4 h-auto relative ${
                            entry.payment_completed ? 'bg-green-50 dark:bg-green-950/20 border-green-200' : ''
                          }`}
                          onClick={() => {
                            setCurrentEntry(entry);
                            setShowReceiptDialog(true);
                          }}
                        >
                          {entry.payment_completed && (
                            <Check className="h-4 w-4 text-green-600 absolute top-2 right-2" />
                          )}
                          <div className="flex items-center gap-4">
                            <div className="text-left">
                              <p className="font-semibold">{format(new Date(entry.date), 'dd MMM yyyy')}</p>
                              <p className="text-xs text-muted-foreground">{entry.time}</p>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="font-bold" style={{ color: supplierColor }}>{formatCurrency(entry.total_amount)}</p>
                            <p className="text-xs text-green-600">Paid: {formatCurrency(entry.paid_amount || 0)}</p>
                            <p className={`text-xs font-semibold ${isOverpaid ? 'text-green-600' : 'text-red-600'}`}>
                              {isOverpaid ? `Extra: ${formatCurrency(Math.abs(outstanding))}` : `Due: ${formatCurrency(outstanding)}`}
                            </p>
                          </div>
                        </Button>
                        <div className="absolute right-2 top-1/2 -translate-y-1/2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 bg-background/95 hover:bg-primary/10"
                            onClick={(e) => handleEditEntryDirect(entry, e)}
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 bg-background/95 hover:bg-destructive/10 text-destructive"
                            onClick={(e) => handleDeleteEntry(entry.id, e)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Weekly Summary View */}
        {viewMode === 'weekly' && (
          <Card className="shadow-soft">
            <CardHeader>
              <CardTitle>Weekly Summary for {format(selectedMonthDate, 'MMMM yyyy')}</CardTitle>
              <CardDescription>Week-by-week breakdown of supplies and payments</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {getWeeklySummary().length === 0 ? (
                  <p className="text-center text-muted-foreground py-8">No entries for this month</p>
                ) : (
                  getWeeklySummary().map((week, idx) => {
                    const isOverpaid = week.outstanding < 0;
                    return (
                      <Card key={idx} className="border-2" style={{ borderColor: supplierColor }}>
                        <CardContent className="pt-6">
                          <div className="flex justify-between items-start mb-4">
                            <h3 className="font-semibold text-lg">{week.weekRange}</h3>
                            <div className="text-right">
                              <p className="text-sm text-muted-foreground">Outstanding</p>
                              <p className={`text-2xl font-bold ${isOverpaid ? 'text-green-600' : 'text-red-600'}`}>
                                {isOverpaid ? `+${formatCurrency(Math.abs(week.outstanding))}` : formatCurrency(week.outstanding)}
                              </p>
                              {isOverpaid && <p className="text-xs text-muted-foreground">(Extra paid)</p>}
                            </div>
                          </div>
                          
                          <div className="grid grid-cols-3 gap-4 mb-4">
                            <div>
                              <p className="text-sm text-muted-foreground">Total Supplied</p>
                              <p className="text-xl font-bold">{formatCurrency(week.supplied)}</p>
                            </div>
                            <div>
                              <p className="text-sm text-muted-foreground">Total Paid</p>
                              <p className="text-xl font-bold text-green-600">{formatCurrency(week.paid)}</p>
                            </div>
                            <div>
                              <p className="text-sm text-muted-foreground">Days</p>
                              <p className="text-xl font-bold">{week.entries.length}</p>
                            </div>
                          </div>

                          <details className="group">
                            <summary className="cursor-pointer text-sm text-muted-foreground hover:text-primary list-none flex items-center gap-2">
                              <span className="group-open:rotate-90 transition-transform">▶</span>
                              View daily breakdown ({week.entries.length} entries)
                            </summary>
                            <div className="mt-3 space-y-2 pl-4">
                              {week.entries.map((entry) => {
                                const entryOutstanding = entry.total_amount - (entry.paid_amount || 0);
                                const entryOverpaid = entryOutstanding < 0;
                                return (
                                  <div key={entry.id} className="relative group flex justify-between items-center py-2 px-3 bg-muted/30 rounded text-sm hover:bg-muted/50 transition-colors">
                                    <span className="font-medium">{format(new Date(entry.date), 'dd MMM yyyy')}</span>
                                    <div className="flex gap-4 items-center text-xs">
                                      <span>Supplied: {formatCurrency(entry.total_amount)}</span>
                                      <span className="text-green-600">Paid: {formatCurrency(entry.paid_amount || 0)}</span>
                                      <span className={`font-semibold ${entryOverpaid ? 'text-green-600' : 'text-red-600'}`}>
                                        {entryOverpaid ? `+${formatCurrency(Math.abs(entryOutstanding))}` : formatCurrency(entryOutstanding)}
                                      </span>
                                      <div className="flex gap-1 ml-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                        <Button
                                          variant="ghost"
                                          size="icon"
                                          className="h-6 w-6"
                                          onClick={(e) => handleEditEntryDirect(entry, e)}
                                        >
                                          <Edit className="h-3 w-3" />
                                        </Button>
                                        <Button
                                          variant="ghost"
                                          size="icon"
                                          className="h-6 w-6 text-destructive hover:bg-destructive/10"
                                          onClick={(e) => handleDeleteEntry(entry.id, e)}
                                        >
                                          <Trash2 className="h-3 w-3" />
                                        </Button>
                                      </div>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </details>
                        </CardContent>
                      </Card>
                    );
                  })
                )}
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {selectedDate && (
        <EntryDialog
          open={showEntryDialog}
          onOpenChange={(open) => {
            setShowEntryDialog(open);
            if (!open) setEditingEntry(null);
          }}
          date={selectedDate}
          supplierName={supplierName}
          onSave={handleEntrySaved}
          existingEntry={editingEntry ? {
            id: editingEntry.id!,
            total_amount: editingEntry.total_amount,
            paid_amount: editingEntry.paid_amount,
            notes: editingEntry.notes
          } : undefined}
        />
      )}

      {currentEntry && (
        <ReceiptDialog
          open={showReceiptDialog}
          onOpenChange={setShowReceiptDialog}
          entry={currentEntry}
          onEntryDeleted={handleEntryDeleted}
          onEditEntry={() => handleEditEntry(currentEntry)}
        />
      )}

      <AlertDialog open={showArchiveDialog} onOpenChange={setShowArchiveDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Archive Old Entries</AlertDialogTitle>
            <AlertDialogDescription>
              This will archive all entries before the selected date. Archived entries will be hidden from view but can be restored later. This is useful when you want to "start fresh" and mark previous payments as settled.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="py-4">
            <Label htmlFor="archive-date">Archive entries before:</Label>
            <Input
              id="archive-date"
              type="date"
              value={archiveBeforeDate ? format(archiveBeforeDate, 'yyyy-MM-dd') : ''}
              onChange={(e) => setArchiveBeforeDate(new Date(e.target.value))}
              className="mt-2"
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleArchiveOldEntries}>
              Archive Entries
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <OpeningBalanceDialog
        open={showOpeningBalanceDialog}
        onOpenChange={setShowOpeningBalanceDialog}
        supplierName={supplierName}
        onBalanceUpdated={fetchEntries}
      />

      <SupplierStatement
        open={showStatementDialog}
        onOpenChange={setShowStatementDialog}
        supplierName={supplierName}
      />
    </div>
  );
}
