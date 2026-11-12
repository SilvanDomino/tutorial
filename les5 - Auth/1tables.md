# Database tabellen
Maak 2 tables aan in de Todo database.

* `users`     
    In deze table komen alle gebruikers met wachtwoord. 
    * **id**        *(int)*
    * **username**  *(varchar(32))*
    * **password**  *(varchar(255))*
* `auth_tokens`
    * **id**                *(int)*
    * **user_id**            *(int)*     
    User ID is een referentie naar de ID van de user. Een user kan zo meerdere Tokens hebben.
    * **token**             *(varchar(255))*
    * **expires_at**   *(datetime)*

