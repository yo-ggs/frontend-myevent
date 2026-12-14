# RGPD — myEvent

myEvent est un projet de fin de formation (La Capsule) : l'application n'est pas publiée.
Ce document résume les données traitées, ce qui est fait pour les protéger, et ce qu'il
faudrait ajouter pour une vraie mise en ligne.

## Données traitées

| Donnée | Pourquoi | Où | Base légale |
|---|---|---|---|
| Prénom, nom, e-mail | Compte, invitations, affichage dans les événements | MongoDB | Exécution du service |
| Mot de passe | Connexion | MongoDB (chiffré avec bcrypt) | Exécution du service |
| Photo de profil, photos et vidéos des posts | Profil, fil de l'événement | Cloudinary | Exécution du service |
| Événements, participations, publications, messages | Fonctionnement de l'app | MongoDB | Exécution du service |
| Position | Centrer la carte, calculer les distances | Envoyée au serveur pour le calcul, **jamais enregistrée** | Consentement (autorisation du téléphone) |
| E-mails envoyés | Validation du compte, invitations | Resend | Exécution du service |

## Ce qui est en place

- **Information** : page « Confidentialité » accessible depuis l'inscription et le Profil
  (`screens/legal/PrivacyScreen.tsx`).
- **Droit de rectification** : modification du profil, de l'e-mail et du mot de passe.
- **Droit à l'effacement** : « Supprimer mon compte » (mot de passe demandé) supprime le compte
  et ses médias sur Cloudinary.
- **Sécurité** : mots de passe chiffrés (bcrypt), routes protégées par token, mot de passe
  redemandé pour les actions sensibles.
- **Minimisation** : photo facultative, position jamais stockée.
- **Confidentialité des événements privés** : visibles seulement par leurs invités.

## Ce qu'il faudrait ajouter pour une mise en ligne

| Ajout | Pourquoi (RGPD) |
|---|---|
| Case de consentement enregistrée (date + version des textes) | Prouver que l'utilisateur a été informé (art. 5.2) |
| CGU | Règles d'usage, base contractuelle du service |
| Vérification de l'âge (15 ans minimum) | Consentement des mineurs (art. 8, loi Informatique et Libertés) |
| Export des données (fichier JSON) | Droit d'accès et de portabilité (art. 15 et 20) |
| Suppression des comptes inactifs ou jamais validés | Limitation de la conservation (art. 5.1.e) |
| Consentement des comptes existants à chaque nouvelle version | Informer aussi les anciens utilisateurs |
| Hébergement en Europe, contrats avec Cloudinary, Resend, MongoDB | Transferts hors UE (art. 44 et suivants), sous-traitants (art. 28) |
| Registre des traitements et procédure de fuite (CNIL sous 72 h) | Art. 30 et 33 |
