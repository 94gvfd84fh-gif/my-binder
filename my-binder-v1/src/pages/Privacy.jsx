import PageHeader from "../ui/PageHeader";

const policySections = [
  {
    title: "What Beacon Collect Is",
    body:
      "Beacon Collect helps collectors track cards, organize binders, create wishlists, discover community activity, and connect with other collectors and stores.",
  },
  {
    title: "Account Information",
    body:
      "When you sign in, Beacon Collect uses Supabase authentication to manage your account. This may include your email address and account identifier so your data can be connected to you.",
  },
  {
    title: "Collection Data",
    body:
      "You may add card names, sets, images, values, conditions, grading details, notes, wishlist items, trade status, sale prices, and binder organization. This information is used to power your collection, analytics, trade list, and profile experience.",
  },
  {
    title: "Profile and Community Data",
    body:
      "If you create a collector or store profile, information like your username, account type, favorite TCG, location, bio, avatar, public binders, and posted store events may be shown in community discovery or public profile views.",
  },
  {
    title: "Feedback",
    body:
      "If you submit feedback, Beacon Collect stores your message, feedback type, and account email so we can understand what to improve.",
  },
  {
    title: "Camera and Photos",
    body:
      "Beacon Collect only accesses your camera or photo library when you choose to take or upload an image (such as a card photo, avatar, banner, or binder cover). We never access your photos in the background.",
  },
  {
    title: "Third-Party Services and Card Search",
    body:
      "Beacon Collect uses Supabase for authentication and cloud storage, Vercel for hosting, and third-party card databases (such as Pokémon TCG API, Scryfall, YGOPRODeck, and public TCG catalogs) to return card details and images when you search. Only the search terms you enter are sent to retrieve results.",
  },
  {
    title: "Affiliate Links",
    body:
      "Beacon Collect participates in the eBay Partner Network affiliate program. When you click optional eBay links on card detail pages and make a qualifying purchase, Beacon Collect may earn a small commission at no extra cost to you. eBay's own privacy policy applies once you leave Beacon Collect.",
  },
  {
    title: "Local Device Storage",
    body:
      "Beacon Collect may use local storage in your browser to remember app preferences, setup progress, saved events, followed collectors, saved shops, and temporary collection data when you are not signed in.",
  },
  {
    title: "How We Use Data",
    body:
      "We use data to run the app, save your collection, show your public profile choices, improve product features, troubleshoot issues, and develop future collector tools.",
  },
  {
    title: "Age Requirement",
    body:
      "Beacon Collect is intended for users aged 13 and older. We do not knowingly collect personal information from children under 13. If we learn an account belongs to someone under 13, we will delete it promptly.",
  },
  {
    title: "Data Deletion",
    body:
      "You can permanently delete your Beacon Collect account and all saved data directly inside the app under Account → Delete account. You can also contact support at beaconcollectapp@gmail.com for help with deletion requests.",
  },
  {
    title: "Contact",
    body:
      "For privacy questions, account help, or deletion requests, contact Beacon Collect support at beaconcollectapp@gmail.com.",
  },
];

function Privacy() {
  return (
    <div>
      <PageHeader
        label="BEACON COLLECT"
        title="Privacy Policy"
        description="How Beacon Collect handles account, collection, profile, and community data."
      />

      <section className="legal-page-card">
        <div className="legal-page-intro">
          <p className="page-label">LAST UPDATED</p>
          <h2>December 28, 2026</h2>
          <p>
            This privacy policy explains what Beacon Collect collects, how the
            app uses that information, and how your account data is handled.
          </p>
        </div>

        <div className="legal-section-list">
          {policySections.map((section) => (
            <article className="legal-section" key={section.title}>
              <h3>{section.title}</h3>
              <p>{section.body}</p>
            </article>
          ))}
        </div>

        <div className="legal-note">
          <p className="page-label">PRODUCT NOTE</p>
          <p>
            Beacon Collect will continue to improve. Features, data fields, and
            public profile controls may change as the product grows.
          </p>
        </div>
      </section>
    </div>
  );
}

export default Privacy;
