VAR rail = false
-> station

=== station ===
Choose a ticket.
* [Take the train #id:train]
    ~ rail = true
    -> platform
* [Take the ferry #id:ferry]
    ~ rail = false
    -> platform

=== platform ===
Ticket accepted.
* [Board #id:board]
    {rail:You board the train.|You board the ferry.}
    -> END
