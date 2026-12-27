import { Link, useParams } from "react-router-dom";
import PageHeader from "../ui/PageHeader";
import CardTile from "../ui/CardTile";
import { collectors } from "../data/communityData";
import { sampleBinderCards } from "../data/sampleBinderCards";

function PublicBinder() {
  const { collectorId } = useParams();

  const collector = collectors.find((collector) => {
    return String(collector.id) === String(collectorId);
  });

  const binderCards = sampleBinderCards[collectorId] || [];

  if (!collector) {
    return (
      <div>
        <PageHeader
          label="PUBLIC BINDER"
          title="Binder Not Found"
          description="This public binder does not exist yet."
        />

        <Link className="secondary-button" to="/community">
          Back to Community
        </Link>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        label="PUBLIC BINDER"
        title={`${collector.username}'s Trade Binder`}
        description="Preview cards this collector may be open to trading."
      />

      <section className="public-binder-page">
        <div className="section-header">
          <div>
            <h2>Trade Binder</h2>
            <p>{collector.tradeStatus}</p>
          </div>

          <Link
            className="secondary-button"
            to={`/community/collector/${collector.id}`}
          >
            Back to Profile
          </Link>
        </div>

        {binderCards.length > 0 ? (
          <div className="collection-grid">
            {binderCards.map((card) => (
              <Link
                key={card.id}
                to={`/community/collector/${collector.id}/card/${card.id}`}
                className="public-card-link"
              >
                <CardTile
                  card={card}
                  clickable={false}
                  showDelete={false}
                  showFavorite={false}
                />
              </Link>
            ))}
          </div>
        ) : (
          <div className="public-binder-empty-state">
            <h3>No public trade cards yet</h3>
            <p>
              This collector has not shared any trade cards in this binder yet.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}

export default PublicBinder;