import { Redirect } from 'expo-router';

/**
 * Point d'entrée. Au lot 1, le choix se fera selon la session :
 * présentation au premier lancement, verrouillage si une session existe.
 */
export default function Index() {
  return <Redirect href="/splash" />;
}
