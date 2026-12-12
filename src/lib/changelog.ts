export type ChangelogEntry = {
  version: string;
  date: string;
  changes: string[];
};

// Newest first. Keep entries short and user-facing, not commit-by-commit.
export const CHANGELOG: ChangelogEntry[] = [
  {
    version: "1.3.0",
    date: "11 décembre 2026",
    changes: [
      "E-mails : tes notifications arrivent aussi par e-mail (réponse à ta proposition, réponse de l'équipe, commentaires, invitations de studio, nouveautés des créateurs que tu suis).",
      "Dans ton profil, onglet « Compte », choisis les e-mails que tu veux recevoir, par catégorie, ou coupe-les tous. Chaque e-mail a aussi un lien pour se désabonner en un clic.",
      "Mot de passe oublié : depuis la page de connexion, reçois un lien par e-mail pour en choisir un nouveau.",
      "Sécurité : un e-mail te prévient quand ton mot de passe ou ton adresse e-mail change.",
      "« Me prévenir » : la fiche et la salle d'attente indiquent combien de personnes attendent déjà le contenu, et l'Espace créateur affiche le nombre de personnes en attente pour chacun de tes contenus.",
      "Signaler un commentaire : dans le menu « ⋯ » d'un commentaire, choisis un motif (spam, harcèlement, spoiler…). L'équipe est prévenue et décide de le garder ou de le supprimer.",
    ],
  },
  {
    version: "1.2.0",
    date: "11 décembre 2026",
    changes: [
      "« Me prévenir » : sur la fiche d'un contenu à venir, sur le bandeau d'une avant-première à l'accueil ou dans sa salle d'attente, un clic suffit pour être prévenu à la sortie, au début du direct ou au prochain épisode d'une série. Tu reçois une notification et un e-mail.",
    ],
  },
  {
    version: "1.1.1",
    date: "11 décembre 2026",
    changes: [
      "Les vidéos ont déménagé vers un nouvel hébergement, plus fiable et sans limite de visionnages.",
      "Lecteur : un menu Réglages pour changer la vitesse de lecture, de 0,5× à 2×. La lecture automatique repart avec le son.",
      "« Ajoutés récemment » ne montre plus que les contenus sortis ces 30 derniers jours. Un nouvel épisode fait revenir sa série.",
      "Envoi de fichiers : les vidéos peuvent maintenant peser jusqu'à 500 Mo (contre 100 Mo avant). Les formats acceptés et la taille maximale s'affichent sous chaque zone d'envoi.",
    ],
  },
  {
    version: "1.1.0",
    date: "10 décembre 2026",
    changes: [
      "Crédits détaillés : indique qui a fait quoi sur chaque film ou série, avec plusieurs rôles par personne. Ils s'affichent sur la fiche, avec un lien vers la page des artistes.",
      "Réponses de l'équipe : un message quand ta proposition est acceptée ou refusée, à retrouver dans ton Espace créateur avec un bouton pour reproposer.",
    ],
  },
  {
    version: "1.0.1",
    date: "10 décembre 2026",
    changes: [
      "Espace créateur : les vues des bandes-annonces s'affichent à part, sans s'ajouter aux vues de tes contenus. On les retrouve sur la ligne d'une annonce, et dans la liste des épisodes d'une série.",
      "Pages artiste : les logos des studios s'affichent proprement, avec des coins qui suivent la forme du logo.",
    ],
  },
  {
    version: "1.0.0",
    date: "10 décembre 2026",
    changes: [
      "Suis tes artistes et studios préférés : un bouton « Suivre » sur leur page, et une notification dès qu'ils publient, programment ou annoncent un nouveau contenu.",
      "Espace créateur : de vraies statistiques, avec les vues par jour sur 7, 30 ou 90 jours, la part de la vidéo regardée en moyenne et la part des spectateurs qui vont jusqu'au bout.",
      "Les vues ne sont plus comptées à l'ouverture de la page, mais après quelques secondes de lecture réelle, une fois par spectateur. Les notes indiquent aussi le nombre d'avis.",
      "Les fiches des films et séries s'ouvrent beaucoup plus vite, épisodes compris.",
      "Ma liste : ajouter un épisode ajoute toute la série. Les épisodes pas encore sortis sont masqués, et le prochain épisode à venir est annoncé.",
      "Studios : le chef de studio choisit qui a travaillé sur chaque projet, pour que chacun n'affiche que ses propres projets sur sa page. Studio ZorAnim est épinglé en tant que studio fondateur.",
      "Les artistes et studios peuvent afficher un lien vers leur portfolio.",
      "Le « Message pour l'équipe » d'une proposition est limité à 1 000 caractères, avec un compteur.",
      "Retouches visuelles : un rouge plus vif partout, et des badges de même taille sur les affiches.",
      "ZorAnim s'affiche mieux dans les résultats de recherche Google.",
    ],
  },
  {
    version: "0.9.1",
    date: "1er décembre 2026",
    changes: [
      "Le calendrier de l'Avent ZorAnim : une case à ouvrir chaque jour jusqu'au 18 décembre, et une surprise à la fin.",
    ],
  },
  {
    version: "0.9.0",
    date: "7 novembre 2026",
    changes: [
      "Nouvelle navigation : Accueil, Catalogue (qui regroupe désormais les catégories), Nouveautés, Créateurs et Ma liste, avec un menu de compte.",
      "Refonte de l'accueil, des Nouveautés et de Ma liste.",
      "La section « Reprendre » reprend chaque film ou épisode là où tu l'avais laissé, et propose directement l'épisode suivant quand tu as fini le précédent.",
      "Lecteur revu : nouvel écran de pause, nouvel écran de fin, infos du programme à côté du bouton retour, son à 50 % par défaut.",
      "Nouvelles pages artiste et studio, avec la possibilité d'ajouter une bannière.",
      "Profil et Espace créateur entièrement repensés.",
      "Les créateurs proposent leurs contenus depuis l'Espace créateur, en choisissant leur sortie : tout de suite, à une date, en avant-première ou sous forme d'annonce. L'équipe valide chaque demande.",
      "Nouveau centre d'aide : FAQ avec recherche, page Contact, conditions et confidentialité mises à jour.",
    ],
  },
  {
    version: "0.8.0",
    date: "6 septembre 2026",
    changes: [
      "Ajout des avant-premières pour les épisodes de série : un épisode peut désormais être diffusé en direct, une seule fois, avant sa sortie officielle (compteur de spectateurs en direct, pause désactivée le temps du direct), avec ou sans sortie programmée à l'avance.",
      "Rejoindre un studio : envoie une demande depuis la page d'un studio existant, le propriétaire n'a plus qu'à accepter ou refuser.",
      "Depuis l'admin, possibilité d'ajouter un épisode à une série déjà publiée sans devoir tout recréer.",
    ],
  },
  {
    version: "0.7.0",
    date: "16 août 2026",
    changes: [
      "Le lecteur vidéo masque désormais sa barre de contrôle après quelques secondes d'inactivité et la fait réapparaître au moindre mouvement de souris.",
      "La page Catalogue affiche des noms de section (« Tout le catalogue », « Bientôt sur ZorAnim »).",
      "Le message d'accueil de l'équipe n'est plus une popup : il est désormais intégré directement sur la page d'accueil.",
      "Ajout d'un indicateur de version et de cette page des mises à jour.",
      "Un encart de nouveautés personnalisable par l'équipe peut désormais apparaître sur la page d'accueil.",
      "Les notes affichent maintenant les demi-étoiles (et plus généralement la vraie note, plus d'arrondi à l'étoile supérieure).",
      "Le hero de la page d'accueil (connecté) occupe maintenant tout l'écran sous la navbar.",
      "Les moins sages d'entre vous pourront désormais goûter au bannissement. Une demande de déban reste possible pour plaider sa cause auprès de l'équipe.",
    ],
  },
  {
    version: "0.6.0",
    date: "15 août 2026",
    changes: [
      "Ajout d'un compte à rebours animé avant l'ouverture officielle du site.",
      "Ajout d'une page de maintenance activable depuis l'admin.",
      "Message de bienvenue de l'équipe visible sur la page d'accueil.",
    ],
  },
  {
    version: "0.5.0",
    date: "13 août 2026",
    changes: [
      "Le catalogue et la lecture des films/séries sont désormais accessibles sans créer de compte.",
      "Corrections d'affichage : nom des séries dans les classements, comptages dans le panel admin.",
    ],
  },
  {
    version: "0.4.0",
    date: "11 août 2026",
    changes: [
      "Nouvelle fiche film/série : sélection de saison avec liste d'épisodes, bouton bande-annonce séparé du film complet.",
    ],
  },
  {
    version: "0.3.0",
    date: "10 août 2026",
    changes: [
      "Ajout des teasers/bandes-annonces pour les films et séries pas encore sortis.",
      "Nouvelle catégorie « Bientôt sur ZorAnim » pour le contenu à venir.",
      "Corrections de comptage pour les studios et les séries multi-épisodes.",
    ],
  },
  {
    version: "0.2.0",
    date: "29 juillet 2026",
    changes: [
      "Ajout des notes, commentaires (réponses et réactions), pages studios, recherche, notifications.",
      "Support complet des séries et des saisons.",
      "Filtres du catalogue, bannière de cookies, référencement (SEO).",
    ],
  },
  {
    version: "0.1.0",
    date: "28 juillet 2026",
    changes: [
      "Lancement : panel admin, système de soumission de films/séries, page d'accueil, favoris et historique, messagerie de contact.",
    ],
  },
];

export const CURRENT_VERSION = CHANGELOG[0].version;
