import { Publication } from "../../types/event";
import PostCard from "./PostCard";
import PollCard from "./PollCard";
import CountdownCard from "./CountdownCard";

// Choisit le bon composant selon le kind de la publication (post, poll, countdown)
export default function PublicationCard({ publication }: { publication: Publication }) {
  switch (publication.kind) {
    case "post":
      return <PostCard publication={publication} />;
    case "poll":
      return <PollCard publication={publication} />;
    case "countdown":
      return <CountdownCard publication={publication} />;
    default:
      return null;
  }
}
