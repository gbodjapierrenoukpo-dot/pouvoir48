# Installer Pouvoir 48 sur un téléphone

## Méthode simple : depuis l'adresse en ligne (Android et iPhone)

L'application est publiée sur GitHub Pages : **https://gbodjapierrenoukpo-dot.github.io/pouvoir48/**

- **Android (Chrome)** : ouvre l'adresse, attends une dizaine de secondes, puis menu **⋮** → **Installer l'application**.
- **iPhone (Safari)** : ouvre l'adresse, attends une dizaine de secondes, puis bouton **Partager** → **Sur l'écran d'accueil**.

Vérifie ensuite en mode avion que l'appli s'ouvre et qu'une loi s'affiche. Ta progression reste sur le téléphone : rien n'est envoyé en ligne.

Pour publier une mise à jour : incrémenter `VERSION` dans `sw.js`, puis `git commit` et `git push`. Les téléphones la récupèrent à l'ouverture suivante avec du réseau.

---

## Méthode locale : câble USB (Android, sans passer par Internet)

Le téléphone accède au serveur du PC par le câble USB, comme s'il tournait sur le téléphone lui-même (`localhost`). Chrome accepte alors d'installer l'application. Une fois installée, elle fonctionne **hors ligne, sans le PC**.

> Cette méthode demande un téléphone **Android** avec **Chrome**. Sur iPhone, Safari exige une adresse HTTPS : il faudrait héberger l'appli en ligne.

## 1. Sur le PC : lancer le serveur

Dans le dossier `C:\Caude\power` :

```powershell
npm run serve
```

Laisse la fenêtre ouverte. Le serveur répond sur `http://localhost:8048`.

## 2. Sur le téléphone : activer le débogage USB (une seule fois)

1. **Paramètres → À propos du téléphone** : appuie 7 fois sur **Numéro de build** (sur Xiaomi : « Version MIUI » ; sur Samsung : **Informations sur le logiciel → Numéro de version**). Le message « Vous êtes maintenant développeur » s'affiche.
2. **Paramètres → Système → Options pour les développeurs** : active **Débogage USB**.
3. Branche le téléphone au PC avec un câble de données. Sur le téléphone, accepte la fenêtre **« Autoriser le débogage USB ? »** (coche « Toujours autoriser sur cet ordinateur »).

## 3. Sur le PC : rediriger le port vers le téléphone

1. Ouvre **Chrome** sur le PC et tape dans la barre d'adresse : `chrome://inspect/#devices`
   (avec Microsoft Edge : `edge://inspect/#devices`).
2. Vérifie que ton téléphone apparaît dans la liste.
3. Clique sur **Port forwarding…**, puis renseigne :
   - Port : `8048`
   - IP address and port : `localhost:8048`
4. Coche **Enable port forwarding** et clique sur **Done**.

## 4. Sur le téléphone : ouvrir et installer

1. Ouvre **Chrome** sur le téléphone et va à l'adresse `http://localhost:8048`.
2. Attends que l'application s'affiche, puis **attends environ 10 secondes** : elle met en cache les 48 lois et la police pour le hors-ligne.
3. Menu **⋮** → **Installer l'application** (ou **Ajouter à l'écran d'accueil**, puis **Installer**).
4. L'icône **Pouvoir 48** apparaît sur l'écran d'accueil.

## 5. Vérifier le hors-ligne

Débranche le câble, passe le téléphone en **mode avion**, puis ouvre Pouvoir 48 depuis son icône. Ouvre une loi et vérifie qu'elle s'affiche. Si c'est le cas, tu peux couper le débogage USB.

## Variante sans câble : par le Wi-Fi

À utiliser si le téléphone n'apparaît pas dans `chrome://inspect`. Le PC et le téléphone doivent être sur le même réseau : même Wi-Fi, ou PC connecté au partage de connexion du téléphone.

1. **PC** : note l'adresse IPv4 Wi-Fi du PC (`ipconfig`, ligne « Adresse IPv4 » de la carte Wi-Fi), par exemple `172.20.10.2`.
2. **Téléphone** : dans Chrome, ouvre `http://172.20.10.2:8048` (remplace par ton adresse).
   - Si la page ne s'ouvre pas, autorise le port 8048 dans le pare-feu Windows. Ouvre PowerShell **en administrateur** sur le PC, puis lance la commande ci-dessous. Elle n'autorise que les appareils du réseau local.
     ```powershell
     New-NetFirewallRule -DisplayName "Pouvoir 48 (port 8048)" -Direction Inbound -Protocol TCP -LocalPort 8048 -RemoteAddress LocalSubnet -Action Allow
     ```
3. **Téléphone** : la page s'affiche, mais Chrome refuse l'installation hors ligne sur une adresse `http`. Pour l'autoriser pour cette seule adresse :
   1. dans Chrome, ouvre `chrome://flags` ;
   2. cherche **Insecure origins treated as secure** ;
   3. saisis `http://172.20.10.2:8048` dans la case, passe le réglage sur **Enabled**, puis appuie sur **Relaunch**.
4. Rouvre `http://172.20.10.2:8048`, attends une dizaine de secondes, puis menu **⋮** → **Installer l'application**.
5. Vérifie en mode avion, comme à l'étape 5.

Pour les mises à jour, l'adresse du PC doit être la même : si elle change, Chrome considère que c'est une autre application, avec une progression vide. Exporte ta sauvegarde avant, puis importe-la dans la nouvelle.

Quand tout fonctionne, tu peux supprimer la règle du pare-feu :

```powershell
Remove-NetFirewallRule -DisplayName "Pouvoir 48 (port 8048)"
```

## À savoir

- **Ta progression reste sur le téléphone**, dans l'application installée. Elle n'est jamais envoyée sur Internet.
- **Sauvegarde régulièrement** : Réglages → **Exporter la sauvegarde**. Si tu effaces les données de Chrome ou désinstalles l'appli, la progression est perdue sans sauvegarde.
- **Mettre à jour l'appli** (après une modification sur le PC) : refais les étapes 1, 3 et 4.1 (serveur, redirection du port, ouvrir `http://localhost:8048`), attends quelques secondes, puis ferme et rouvre l'application. La progression est conservée.
- L'adresse doit rester exactement `http://localhost:8048` : avec un autre port ou une autre adresse, Chrome considère que c'est une autre application, avec une progression vide.
