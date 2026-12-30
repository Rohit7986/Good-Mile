# Good Mile: third-party services, costs and ownership

Spec section 19, item 10. Prices were checked on 30 December 2026 from each provider's pricing page and change over time; confirm before signing up. All amounts in US dollars.

| Service | Used for | Plan now | Recommended for launch | Approx. monthly cost |
| --- | --- | --- | --- | --- |
| Vercel | Hosting the website, admin and portal | Hobby (free, non-commercial use only) | Pro | $20 per team member |
| Neon | PostgreSQL database | Free | Launch, history window 7 days | Usage based, no minimum; Neon estimates about $15 for a small database |
| DigitalOcean Spaces | Private document storage (bucket `goodmile`) | $5 subscription | Same | $5 (includes 250 GiB storage and 1 TiB outbound transfer) |
| Twilio SendGrid | All outgoing email | Free trial (100 emails a day for 60 days) | Essentials | from $19.95 |
| Google reCAPTCHA (Google Cloud project `good-mile-website`) | Spam protection on website forms | Free tier | Same | $0 at Good Mile's volume (check Google Cloud billing) |
| Cloudmersive | Virus scan of uploaded documents | Not set up | Free tier first, paid if more than 600 uploads a month | $0 (600 calls a month free), paid from $19.99 |
| Plausible (optional) | Privacy-friendly website analytics, no cookies | Not set up | Starter | from $9 (10k pageviews) |
| OpenFreeMap | Map tiles on tracking pages | Free, no account | Same | $0 |
| GitHub | Source code and nightly backup job | Free | Same | $0 |
| Domain goodmile.org | Website address | Held by Good Mile's registrar | Same | Registrar's yearly fee |

**Expected total at launch:** about $70 to $90 a month (Vercel Pro for one seat, Neon Launch, Spaces, SendGrid Essentials), plus Plausible and Cloudmersive if chosen.

## Account ownership

The spec asks that Good Mile owns or controls the domain, hosting, code, database, email, analytics and API accounts. Today these accounts were opened by ITS (Impeccable Technology Solutions) to build the system:

| Account | Current owner | Action before handover |
| --- | --- | --- |
| GitHub repository `Rohit7986/Good-Mile` | ITS | Transfer to a Good Mile GitHub organization, or add Good Mile as owner |
| Vercel team | ITS | Transfer the project to a Good Mile team (Vercel supports project transfer) |
| Neon project | ITS | Transfer the project to a Good Mile Neon organization |
| DigitalOcean (Spaces) | ITS | Move to a Good Mile DigitalOcean team, or copy the bucket |
| SendGrid | ITS | Create under Good Mile, authenticate goodmile.org, swap the API key |
| Google Cloud project (reCAPTCHA) | ITS | Add Good Mile as owner |
| Domain goodmile.org | Good Mile | Keep; add the DNS records for Vercel and SendGrid |

Each move ends with: new keys put in Vercel, redeploy, old keys deleted.
