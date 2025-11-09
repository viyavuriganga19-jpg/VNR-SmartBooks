import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Clock, Edit, Trash2, Receipt } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import { ReceiptDialog } from "@/components/ReceiptDialog";
import { EntryDialog } from "@/components/EntryDialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface Entry {
  id: string;
  supplier_name: string;
  date: string;
  time: string;
  total_amount: number;
  paid_amount: number;
  notes: string | null;
  receipt_id: string;
  created_at: string;
}

export default function EntryHistory() {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedEntry, setSelectedEntry] = useState<Entry | null>(null);
  const [showReceipt, setShowReceipt] = useState(false);
  const [deleteEntry, setDeleteEntry] = useState<Entry | null>(null);
  const [editingEntry, setEditingEntry] = useState<Entry | null>(null);
  const [showEditDialog, setShowEditDialog] = useState(false);

  useEffect(() => {
    fetchEntries();
  }, []);

  const fetchEntries = async () => {
    const { data, error } = await supabase
      .from("supplier_entries")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50);

    if (error) {
      toast.error("Failed to fetch entries");
      console.error(error);
    } else {
      setEntries(data || []);
    }
    setLoading(false);
  };

  const handleDelete = async (entry: Entry) => {
    const { error } = await supabase
      .from("supplier_entries")
      .delete()
      .eq("id", entry.id);

    if (error) {
      toast.error("Failed to delete entry");
      console.error(error);
    } else {
      toast.success("Entry deleted successfully");
      setEntries(entries.filter((e) => e.id !== entry.id));
      setDeleteEntry(null);
    }
  };

  const handleEditEntry = (entry: Entry) => {
    setEditingEntry(entry);
    setShowReceipt(false);
    setShowEditDialog(true);
  };

  const handleEntrySaved = () => {
    fetchEntries();
    setShowEditDialog(false);
    setEditingEntry(null);
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      minimumFractionDigits: 2,
    }).format(amount);
  };

  const groupByDate = (entries: Entry[]) => {
    const groups: Record<string, Entry[]> = {};
    entries.forEach((entry) => {
      const date = format(new Date(entry.created_at), "MMMM d, yyyy");
      if (!groups[date]) groups[date] = [];
      groups[date].push(entry);
    });
    return groups;
  };

  const groupedEntries = groupByDate(entries);

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-muted/20">
      <header className="sticky top-0 z-10 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="flex h-16 items-center gap-4 px-6">
          <SidebarTrigger />
          <div className="flex items-center gap-2">
            <Clock className="h-5 w-5 text-primary" />
            <h1 className="text-xl font-semibold">Entry History</h1>
          </div>
        </div>
      </header>

      <main className="container mx-auto p-6 space-y-6">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
              <p className="text-muted-foreground">Loading entries...</p>
            </div>
          </div>
        ) : entries.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <Clock className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
              <p className="text-muted-foreground">No entries found</p>
            </CardContent>
          </Card>
        ) : (
          Object.entries(groupedEntries).map(([date, dateEntries]) => (
            <Card key={date} className="shadow-soft">
              <CardHeader>
                <CardTitle className="text-lg">{date}</CardTitle>
                <CardDescription>{dateEntries.length} entries</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {dateEntries.map((entry) => {
                  const outstanding = entry.total_amount - entry.paid_amount;
                  return (
                    <div
                      key={entry.id}
                      className="flex items-center justify-between p-4 border rounded-lg bg-card hover:bg-accent/50 transition-colors"
                    >
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <h3 className="font-semibold">{entry.supplier_name}</h3>
                          <span className="text-xs text-muted-foreground">
                            {entry.time}
                          </span>
                        </div>
                        <div className="text-sm space-y-1">
                          <div className="flex gap-4">
                            <span className="text-muted-foreground">
                              Total: <span className="font-medium text-foreground">{formatCurrency(entry.total_amount)}</span>
                            </span>
                            <span className="text-muted-foreground">
                              Paid: <span className="font-medium text-green-600">{formatCurrency(entry.paid_amount)}</span>
                            </span>
                            <span className="text-muted-foreground">
                              Outstanding: <span className="font-medium text-red-600">{formatCurrency(outstanding)}</span>
                            </span>
                          </div>
                          {entry.notes && (
                            <p className="text-xs text-muted-foreground italic">
                              {entry.notes}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setSelectedEntry(entry);
                            setShowReceipt(true);
                          }}
                        >
                          <Receipt className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleEditEntry(entry)}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setDeleteEntry(entry)}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          ))
        )}
      </main>

      {selectedEntry && (
        <ReceiptDialog
          open={showReceipt}
          onOpenChange={setShowReceipt}
          entry={selectedEntry}
          onEntryDeleted={fetchEntries}
          onEditEntry={() => handleEditEntry(selectedEntry)}
        />
      )}

      {editingEntry && (
        <EntryDialog
          open={showEditDialog}
          onOpenChange={setShowEditDialog}
          date={new Date(editingEntry.date)}
          supplierName={editingEntry.supplier_name}
          onSave={handleEntrySaved}
          existingEntry={{
            id: editingEntry.id,
            total_amount: editingEntry.total_amount,
            paid_amount: editingEntry.paid_amount,
            notes: editingEntry.notes,
          }}
        />
      )}

      <AlertDialog open={!!deleteEntry} onOpenChange={() => setDeleteEntry(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Entry?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this entry for {deleteEntry?.supplier_name}?
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteEntry && handleDelete(deleteEntry)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
