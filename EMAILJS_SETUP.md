# Quote email notifications

This integration uses EmailJS with a connected Gmail service, so it does not require a custom sending domain. It sends custom print requests to `print.shipping07@gmail.com` from the `/api/quotes` handler.

## EmailJS setup

1. In EmailJS, add a Gmail email service connected to the inbox you want to send from.
2. Create a template with **To Email** fixed to `print.shipping07@gmail.com` and **Reply To** set to `{{email}}`.
3. Include these fields in the subject/body: `{{quote_code}}`, `{{name}}`, `{{email}}`, `{{phone}}`, `{{material}}`, `{{layer_resolution}}`, `{{surface_finish}}`, `{{weight_grams}}`, `{{quantity}}`, `{{estimated_total}}`, `{{estimated_hours}}`, `{{model_url}}`, and `{{notes}}`.
4. Restrict allowed origins in EmailJS to `https://print-shipping.pages.dev`.
5. Add the EmailJS service ID, template ID, and public key to the Cloudflare Pages environment as `EMAILJS_SERVICE_ID`, `EMAILJS_TEMPLATE_ID`, and `EMAILJS_PUBLIC_KEY`.

The quote remains saved in D1 if the email provider is unavailable. The API logs notification failures without exposing provider details to the customer.
