import { useState, useEffect } from "react";
import { NavLink } from "react-router-dom";
import { Plus, Home, BarChart3, Leaf, DollarSign, Bell, Clock, Trash2, MoreVertical } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { AddSupplierDialog } from "@/components/AddSupplierDialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
  SidebarTrigger,
} from "@/components/ui/sidebar";

const supplierColors = [
  "hsl(var(--supplier-yr))",
  "hsl(var(--supplier-vzd))",
  "hsl(var(--supplier-seenu))",
  "hsl(142, 70%, 45%)",
  "hsl(280, 70%, 55%)",
  "hsl(30, 80%, 50%)",
];

export function AppSidebar() {
  const [suppliers, setSuppliers] = useState<Array<{ name: string; path: string; color: string }>>([]);
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [supplierToDelete, setSupplierToDelete] = useState<string | null>(null);

  useEffect(() => {
    fetchSuppliers();
  }, []);

  const fetchSuppliers = async () => {
    const { data } = await supabase
      .from('supplier_settings')
      .select('supplier_name')
      .order('supplier_name');

    if (data) {
      const supplierList = data.map((s, idx) => ({
        name: s.supplier_name,
        path: `/supplier/${s.supplier_name.toLowerCase().replace(/\s+/g, '-')}`,
        color: supplierColors[idx % supplierColors.length],
      }));
      setSuppliers(supplierList);
    }
  };

  const handleDeleteSupplier = async () => {
    if (!supplierToDelete) return;

    try {
      // Delete all entries for this supplier
      const { error: entriesError } = await supabase
        .from('supplier_entries')
        .delete()
        .eq('supplier_name', supplierToDelete);

      if (entriesError) throw entriesError;

      // Delete supplier settings
      const { error: settingsError } = await supabase
        .from('supplier_settings')
        .delete()
        .eq('supplier_name', supplierToDelete);

      if (settingsError) throw settingsError;

      toast.success(`${supplierToDelete} deleted successfully`);
      setDeleteDialogOpen(false);
      setSupplierToDelete(null);
      fetchSuppliers();
    } catch (error) {
      console.error('Error deleting supplier:', error);
      toast.error('Failed to delete supplier');
    }
  };

  return (
    <Sidebar className="border-r">
      <SidebarHeader className="border-b px-6 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary">
            <Leaf className="h-6 w-6 text-primary-foreground" />
          </div>
          <div>
            <h2 className="text-lg font-semibold">VNR Smart-Book</h2>
            <p className="text-xs text-muted-foreground">Nuzvid, Eluru District</p>
          </div>
        </div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Navigation</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton asChild>
                  <NavLink to="/" end className={({ isActive }) => isActive ? "bg-accent text-accent-foreground" : ""}>
                    <Home className="h-4 w-4" />
                    <span>Dashboard</span>
                  </NavLink>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton asChild>
                  <NavLink to="/profit" className={({ isActive }) => isActive ? "bg-accent text-accent-foreground" : ""}>
                    <DollarSign className="h-4 w-4" />
                    <span>Profit Analysis</span>
                  </NavLink>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton asChild>
                  <NavLink to="/pending" className={({ isActive }) => isActive ? "bg-accent text-accent-foreground" : ""}>
                    <Bell className="h-4 w-4" />
                    <span>Pending Payments</span>
                  </NavLink>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton asChild>
                  <NavLink to="/entry-history" className={({ isActive }) => isActive ? "bg-accent text-accent-foreground" : ""}>
                    <Clock className="h-4 w-4" />
                    <span>Entry History</span>
                  </NavLink>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton asChild>
                  <NavLink to="/reports" className={({ isActive }) => isActive ? "bg-accent text-accent-foreground" : ""}>
                    <BarChart3 className="h-4 w-4" />
                    <span>Reports</span>
                  </NavLink>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel>Suppliers</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {suppliers.map((supplier) => (
                <SidebarMenuItem key={supplier.path} className="group relative">
                  <SidebarMenuButton asChild>
                    <NavLink to={supplier.path} className={({ isActive }) => isActive ? "bg-accent text-accent-foreground" : ""}>
                      <div className="h-3 w-3 rounded-full" style={{ backgroundColor: supplier.color }} />
                      <span>{supplier.name}</span>
                    </NavLink>
                  </SidebarMenuButton>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        className="absolute right-2 top-1/2 -translate-y-1/2 h-6 w-6 p-0 opacity-0 group-hover:opacity-100 transition-opacity"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <MoreVertical className="h-3 w-3" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem 
                        className="text-red-600 focus:text-red-600 focus:bg-red-50 dark:focus:bg-red-950"
                        onClick={() => {
                          setSupplierToDelete(supplier.name);
                          setDeleteDialogOpen(true);
                        }}
                      >
                        <Trash2 className="h-4 w-4 mr-2" />
                        Delete Supplier
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <div className="mt-auto border-t p-4">
          <Button className="w-full" variant="outline" size="lg" onClick={() => setAddDialogOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Add Supplier
          </Button>
        </div>
      </SidebarContent>

      <AddSupplierDialog 
        open={addDialogOpen} 
        onOpenChange={setAddDialogOpen}
        onSupplierAdded={fetchSuppliers}
      />

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Supplier?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete <span className="font-semibold">{supplierToDelete}</span>? 
              This will permanently delete all entries, settings, and data associated with this supplier. 
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setSupplierToDelete(null)}>Cancel</AlertDialogCancel>
            <AlertDialogAction 
              onClick={handleDeleteSupplier}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete Supplier
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Sidebar>
  );
}
