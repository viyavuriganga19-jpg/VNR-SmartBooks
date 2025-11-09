import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface NotificationRequest {
  supplierName: string;
  phoneNumber: string;
  message: string;
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { supplierName, phoneNumber, message }: NotificationRequest = await req.json();

    // Create WhatsApp message URL
    const whatsappUrl = `https://wa.me/${phoneNumber.replace(/\D/g, '')}?text=${encodeURIComponent(message)}`;

    console.log(`WhatsApp notification prepared for ${supplierName} at ${phoneNumber}`);
    console.log(`Message: ${message}`);
    console.log(`WhatsApp URL: ${whatsappUrl}`);

    // In a production environment, you would integrate with WhatsApp Business API
    // For now, we'll just log and return the URL
    
    return new Response(
      JSON.stringify({ 
        success: true, 
        whatsappUrl,
        message: "WhatsApp notification URL generated. Open this URL to send the message." 
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  } catch (error: any) {
    console.error("Error in send-whatsapp-notification:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  }
});

/* 
To enable automated WhatsApp notifications:
1. Sign up for WhatsApp Business API (https://business.whatsapp.com/)
2. Get your API credentials
3. Add them as secrets: WHATSAPP_API_KEY, WHATSAPP_PHONE_NUMBER_ID
4. Replace the URL generation above with actual API call

Example with Twilio WhatsApp API:
const accountSid = Deno.env.get("TWILIO_ACCOUNT_SID");
const authToken = Deno.env.get("TWILIO_AUTH_TOKEN");
const twilioPhoneNumber = Deno.env.get("TWILIO_WHATSAPP_NUMBER");

const response = await fetch(
  `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`,
  {
    method: "POST",
    headers: {
      "Authorization": `Basic ${btoa(`${accountSid}:${authToken}`)}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      From: `whatsapp:${twilioPhoneNumber}`,
      To: `whatsapp:${phoneNumber}`,
      Body: message,
    }),
  }
);
*/