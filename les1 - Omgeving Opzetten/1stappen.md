# Start van de Todo opdracht
Welkom bij het begin van de Todo opdracht. De komende weken gaan we aan de slag met een fullstack applicatie bouwen. 
De applicatie bestaat uit twee onderdelen;
* De backend die draait via docker bestaat uit een database en PHP. 
* De frontend die draait via vite, deze maakt gebruik van fetch requests.

Het einddoel is een Todo applicatie waarbij de gebruiker kan inloggen en todo's kan neerzetten. Deze todo's worden opgeslagen in de database. 

## Leerdoelen
Je leert hoe een losse API en frontend gebouwd worden.
De student leert een API bouwen in PHP.
De student leert docker gebruiken om een ontwikkelomgeving op te zetten.
De student leert SQL te gebruiken voor eenvoudige CRUD operaties
* Create: aanmaken van nieuwe rijen in de database
* Read: Lezen van gegevens uit de database
* Update: Aanpassen van gegevens uit de database
* Delete: Verwijderen van gegevens uit de database. 

De student gaat zelfstandig security maatregelen toepassen zoals:
* Sanitizing input.
* Hashen van wachtwoorden
* PHP versies updaten

De student leert hoe inloggen werkt op website.

De student gaat verder met het leren van het bouwen van dynamische frontend applicaties door middel van javascript.
De student gaat verder met het leren van gebruik maken van de Fetch API.


## Stappen
### Stap 1: Project opstarten
* Folder voor backend
    * index.php met 'hello world'.
* Folder voor frontend
* Docker compose opzetten

### Stap 2: Todo's ophallen
Een php script (API) schrijven dat:
* Verbinding maakt met de database.
* Gebruik maakt van SELECT om alle todo's op te halen.
* Alle todo's echo'd als een JSON.
Een html/css/js website die:
* Een fetch request verstuurd naar de API (het php script) om de todo's op te halen
* De todo's weergeeft.

### Stap 3: Add Todo's
Bruno (of Postman, of Insomnia) gebruiken om een API route te testen.
In de frontend wordt een *todo* aangemaakt
* Er is een text input veld en een button.
* Wanneer op de button wordt gedrukt dan wordt de inhoud van het textfield naar de server verstuurd.
Een php script (API) schrijven dat:
* Het verzoek van de client uitleest en de todo toevoegt aan de database.

### Stap 4: Todo's aanpassen
* Todo's kunnen afgevinkt worden (en/of verwijdert)

### Stap 5: Authentication
* Manieren van Authentication

