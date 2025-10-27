import { Webhook } from "https://esm.sh/standardwebhooks@1.0.0";
import { Resend } from "https://esm.sh/resend@2.0.0";

const resend = new Resend(Deno.env.get('RESEND_API_KEY') as string);
const hookSecret = Deno.env.get('SEND_EMAIL_HOOK_SECRET') as string;

function generateMayoGenEmail(
  verifyUrl: string,
  token: string,
  email: string,
  emailActionType: string
): string {
  const isSignup = emailActionType === 'signup';
  const isRecovery = emailActionType === 'recovery';
  
  const title = isSignup 
    ? 'Welcome to MayoGen!' 
    : isRecovery 
    ? 'Reset Your Password' 
    : 'Verify Your Email';
    
  const message = isSignup
    ? "Thank you for signing up. We're excited to have you on board! Click the button below to confirm your email address and start creating amazing videos."
    : isRecovery
    ? "We received a request to reset your password. Click the button below to create a new password for your MayoGen account."
    : "Please verify your email address to continue using MayoGen.";
    
  const buttonText = isSignup 
    ? 'Confirm Email' 
    : isRecovery 
    ? 'Reset Password' 
    : 'Verify Email';

  return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
      </head>
      <body style="margin: 0; padding: 0; background-color: #0f0f0f; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;">
        <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #0f0f0f; padding: 40px 20px;">
          <tr>
            <td align="center">
              <table width="600" cellpadding="0" cellspacing="0" style="background-color: #1a1a1a; border-radius: 12px; padding: 40px 20px; max-width: 600px;">
                
                <!-- Logo/Header -->
                <tr>
                  <td style="text-align: center; padding-bottom: 32px;">
                    <h1 style="color: #ffffff; font-size: 32px; font-weight: bold; margin: 0 0 8px 0;">🎬 MayoGen</h1>
                    <p style="color: #9b87f5; font-size: 14px; margin: 0;">AI-Powered Video Generation</p>
                  </td>
                </tr>
                
                <!-- Divider -->
                <tr>
                  <td style="padding: 0 0 32px 0;">
                    <hr style="border: none; border-top: 1px solid #333333; margin: 0;">
                  </td>
                </tr>
                
                <!-- Main Content -->
                <tr>
                  <td style="text-align: center;">
                    <h2 style="color: #ffffff; font-size: 24px; font-weight: bold; margin: 0 0 16px 0;">${title}</h2>
                    <p style="color: #cccccc; font-size: 16px; line-height: 24px; margin: 16px 0;">${message}</p>
                  </td>
                </tr>
                
                <!-- Action Button -->
                <tr>
                  <td style="text-align: center; padding: 32px 0;">
                    <a href="${verifyUrl}" style="background-color: #9b87f5; border-radius: 8px; color: #ffffff; font-size: 16px; font-weight: bold; text-decoration: none; padding: 16px 32px; display: inline-block; max-width: 280px;">${buttonText}</a>
                  </td>
                </tr>
                
                <!-- Alternative Code -->
                <tr>
                  <td style="text-align: center;">
                    <p style="color: #cccccc; font-size: 16px; margin: 16px 0;">Or copy and paste this verification code:</p>
                    <div style="background-color: #0f0f0f; border-radius: 8px; border: 1px solid #333333; color: #9b87f5; font-size: 18px; font-weight: bold; text-align: center; letter-spacing: 2px; padding: 16px; margin: 16px 0 32px 0;">${token}</div>
                  </td>
                </tr>
                
                <!-- Divider -->
                <tr>
                  <td style="padding: 32px 0;">
                    <hr style="border: none; border-top: 1px solid #333333; margin: 0;">
                  </td>
                </tr>
                
                <!-- Footer -->
                <tr>
                  <td style="text-align: center;">
                    <p style="color: #666666; font-size: 12px; line-height: 18px; margin: 8px 0;">If you didn't request this email, you can safely ignore it.</p>
                    <p style="color: #666666; font-size: 12px; line-height: 18px; margin: 8px 0;">This email was sent to <strong>${email}</strong></p>
                    <p style="color: #9b87f5; font-size: 14px; font-weight: bold; margin: 16px 0 0 0;"><strong>MayoGen</strong> - Create stunning videos with AI</p>
                  </td>
                </tr>
                
              </table>
            </td>
          </tr>
        </table>
      </body>
    </html>
  `;
}

Deno.serve(async (req) => {
  console.log('Received auth email request');
  
  if (req.method !== 'POST') {
    console.log('Invalid method:', req.method);
    return new Response('not allowed', { status: 400 });
  }

  const payload = await req.text();
  const headers = Object.fromEntries(req.headers);
  
  // Skip webhook verification if secret is not set (for testing)
  let emailData;
  if (hookSecret) {
    try {
      const wh = new Webhook(hookSecret);
      emailData = wh.verify(payload, headers) as {
        user: {
          email: string;
        };
        email_data: {
          token: string;
          token_hash: string;
          redirect_to: string;
          email_action_type: string;
          site_url: string;
        };
      };
    } catch (error) {
      console.error('Webhook verification failed:', error);
      return new Response(
        JSON.stringify({ error: 'Invalid webhook signature' }),
        {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        }
      );
    }
  } else {
    // For testing without webhook secret
    emailData = JSON.parse(payload);
  }

  const {
    user,
    email_data: { token, token_hash, redirect_to, email_action_type },
  } = emailData;

  console.log('Processing email for:', user.email, 'Type:', email_action_type);

  try {
    const verifyUrl = `${Deno.env.get('SUPABASE_URL')}/auth/v1/verify?token=${token_hash}&type=${email_action_type}&redirect_to=${redirect_to}`;
    const html = generateMayoGenEmail(verifyUrl, token, user.email, email_action_type);

    console.log('Sending email via Resend...');
    const { data, error } = await resend.emails.send({
      from: 'MayoGen <onboarding@resend.dev>',
      to: [user.email],
      subject: email_action_type === 'signup' 
        ? 'Welcome to MayoGen - Confirm Your Email'
        : email_action_type === 'recovery'
        ? 'Reset Your MayoGen Password'
        : 'Verify Your MayoGen Email',
      html,
    });
    
    if (error) {
      console.error('Resend error:', error);
      throw error;
    }
    
    console.log('Email sent successfully:', data);
    
    return new Response(JSON.stringify({ success: true, data }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Error in send-auth-email function:', error);
    return new Response(
      JSON.stringify({
        error: {
          message: error instanceof Error ? error.message : 'Unknown error occurred',
        },
      }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }
});
