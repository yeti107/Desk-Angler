import { JournalSpread } from "./Journal";

type ComingSoonProps = {
  title: string;
  // One line on what the feature will be.
  blurb: string;
};

// The page behind a tab whose feature isn't in this build yet (Customise and
// Trade in early access). Uses the Home page's centred layout.
function ComingSoon({ title, blurb }: ComingSoonProps) {
  return (
    <JournalSpread
      left={
        <div className="home">
          <h2>{title}</h2>
          <p className="hand hand-red">Coming soon!</p>
          <p className="hand">{blurb}</p>
        </div>
      }
    />
  );
}

export default ComingSoon;
