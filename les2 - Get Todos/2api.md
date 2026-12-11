# API route
Deze stap gaan we onze PHP code schrijven. 
Aan het einde van dit hoofdstuk kunnen we naar [http://localhost:8080/api/todos.php](http://localhost:8080/api/todos.php) gaan en dan komt ongeveer het volgende er uit:

```json
[
  {
    "text": "Wash dishes",
    "id": "1",
    "status": "todo"
  },
  {
    "text": "Walk pidgeon",
    "id": "2",
    "status": "todo"
  }
]
```
Ik ga er hierbij vanuit dat je de basis beheerst van SQL en PHP, en de basis kent van CRUD (create, read, update delete) operaties. 

1. [Maak verbinding met de database](https://www.w3schools.com/php/php_mysql_connect.asp)    
    * Gebruik de PDO methode om een verbinding te maken met jouw database.
    * Controleer of de verbinding werkt.
2. [Voer een SELECT-query uit](https://www.w3schools.com/php/php_mysql_select.asp)     `SELECT * FROM todos`
    * Haal alle todo’s op uit de tabel todos.
    * ```$result->fetchAll(PDO::FETCH_ASSOC)```
3. Zet de resultaten om naar JSON    
    * Gebruik json_encode() om de data om te zetten naar JSON.
    * Zorg dat je een array terugstuurt.
4. Stuur de juiste header mee    
    * Voeg toe boven de echo met JSON:  `header('Content-Type: application/json');`
    * Dit zorgt er voor dat jouw browser weet dat er JSON binnen komt.
