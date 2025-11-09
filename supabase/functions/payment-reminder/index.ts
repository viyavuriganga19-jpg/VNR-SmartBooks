import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Get VZD supplier details
    const { data: vzdSupplier, error: supplierError } = await supabase
      .from('supplier_settings')
      .select('*')
      .ilike('supplier_name', '%vzd%')
      .maybeSingle();

    if (supplierError || !vzdSupplier) {
      console.log('VZD supplier not found');
      return new Response(
        JSON.stringify({ message: "VZD supplier not found" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 200 }
      );
    }

    // Get all non-archived entries for VZD
    const { data: entries, error: entriesError } = await supabase
      .from('supplier_entries')
      .select('*')
      .eq('supplier_name', vzdSupplier.supplier_name)
      .eq('archived', false)
      .order('date', { ascending: true });

    if (entriesError) throw entriesError;

    // Calculate balance
    const openingBalance = vzdSupplier.opening_balance || 0;
    const totalSupplied = entries?.reduce((sum, entry) => sum + Number(entry.total_amount), 0) || 0;
    const totalPaid = entries?.reduce((sum, entry) => sum + Number(entry.paid_amount || 0), 0) || 0;
    const currentBalance = openingBalance + totalSupplied - totalPaid;

    // Only send reminder if there's an outstanding balance
    if (currentBalance > 0 && vzdSupplier.phone_number) {
      const message = `
🔔 VNR Smart-Book Payment Reminder

Supplier: ${vzdSupplier.supplier_name}
Current Outstanding Balance: ₹${currentBalance.toFixed(2)}

This is a bi-weekly reminder for your pending payment.

Please make the payment at your earliest convenience.

Shop: Nuzvid, Eluru District
Contact: 8008609714
      `.trim();

      // Call WhatsApp notification function
      const { data: whatsappData, error: whatsappError } = await supabase.functions.invoke(
        'send-whatsapp-notification',
        {
          body: {
            supplierName: vzdSupplier.supplier_name,
            phoneNumber: vzdSupplier.phone_number,
            message: message,
          }
        }
      );

      if (whatsappError) {
        console.error('WhatsApp error:', whatsappError);
      } else {
        console.log('Reminder sent successfully:', whatsappData);
      }
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: "Payment reminder processed",
        balance: currentBalance 
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  } catch (error: any) {
    console.error("Error in payment-reminder:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  }
});
