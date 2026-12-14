import { Publication } from '../../types/event';
import PostCard from './PostCard';
import PollCard from './PollCard';
import CountdownCard from './CountdownCard';

// Choisit le bon composant selon le kind de la publication (post, poll, countdown).
// canPin / onTogglePin / canEdit / onEdit / canDelete / onDelete ne servent qu'aux posts
// (épingler, modifier, supprimer). myId / canVote / onVote servent aux sondages ;
// canDelete / onDelete servent aux posts et aux sondages. canVote (invitation acceptée) sert aussi
// à aimer et commenter un post ; canModerate (orga, coorgas) à supprimer tous les commentaires.
type Props = {
  publication: Publication;
  myId?: string;
  canVote?: boolean;
  onVote?: (optionIds: string[]) => void;
  canModerate?: boolean;
  canPin?: boolean;
  onTogglePin?: () => void;
  canEdit?: boolean;
  onEdit?: () => void;
  canDelete?: boolean;
  onDelete?: () => void;
};

export default function PublicationCard({
  publication,
  myId,
  canVote,
  onVote,
  canModerate,
  canPin,
  onTogglePin,
  canEdit,
  onEdit,
  canDelete,
  onDelete,
}: Props) {
  switch (publication.kind) {
    case 'post':
      return (
        <PostCard
          publication={publication}
          myId={myId}
          canReact={canVote}
          canModerate={canModerate}
          canPin={canPin}
          onTogglePin={onTogglePin}
          canEdit={canEdit}
          onEdit={onEdit}
          canDelete={canDelete}
          onDelete={onDelete}
        />
      );
    case 'poll':
      return (
        <PollCard
          publication={publication}
          myId={myId}
          canVote={canVote}
          onVote={onVote}
          canDelete={canDelete}
          onDelete={onDelete}
        />
      );
    case 'countdown':
      return <CountdownCard publication={publication} />;
    default:
      return null;
  }
}
