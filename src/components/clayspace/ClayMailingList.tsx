"use client";
import { NewsletterForm } from "./Embeds";

/* --------------------------------------------------------------------------
   Mailing list signup.

   The live site puts this on nearly every page — it's how registration windows
   and events get announced. Sits in the shared footer so it's everywhere.

   Subscribes through the studio's own EmailOctopus form (the same one the live
   site embeds), so sign-ups land on the existing list. Form id: see
   src/lib/integrations.
   -------------------------------------------------------------------------- */

const ClayMailingList = () => (
    <div className="cs-mailing">
        <div className="cs-mailing-copy">
            <h4>Join our mailing list</h4>
            <p>
                Be first to hear about registration windows, workshops and events.
            </p>
        </div>
        <NewsletterForm />
    </div>
);

export default ClayMailingList;
