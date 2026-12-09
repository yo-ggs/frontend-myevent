import { Publication } from "../../types/event";
import PostCard from "./PostCard";
import PollCard from "./PollCard";
import CountdownCard from "./CountdownCard";

// Choisit le bon composant selon le kind de la publication (post, poll, countdown).
// canPin / onTogglePin ne servent qu'aux posts (épingler).
type Props = { publication: Publication; canPin?: boolean; onTogglePin?: () => void };

export default function PublicationCard({ publication, canPin, onTogglePin }: Props) {
  switch (publication.kind) {
    case "post":
      return <PostCard publication={publication} canPin={canPin} onTogglePin={onTogglePin} />;
    case "poll":
      return <PollCard publication={publication} />;
    case "countdown":
      return <CountdownCard publication={publication} />;
    default:
      return null;
  }
}
