use strict;
use warnings;
use PVE::AccessControl;

# Both values arrive on stdin, not in command line arguments or logs.
my ($ticket, $csrf) = <STDIN>;
chomp($ticket, $csrf);
my ($user, $age, $challenge) = PVE::AccessControl::verify_ticket($ticket);
die "no session\n" if !$user || $challenge || $user ne 'root@pam';
PVE::AccessControl::verify_csrf_prevention_token($user, $csrf);
print "ok";
