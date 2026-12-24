import { Card, CardContent, CardHeader } from '~/components/ui/card';
import { Badge } from '~/components/ui/badge';
import { Users, Calendar, DollarSign, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatCurrency, pluralize } from '~/lib/format';

interface Settlement {
  id: string;
  name: string;
  participantCount: number;
  totalExpenses: number;
  lastActivity: string;
  userBalance: number;
}

interface SettlementCardProps {
  settlement: Settlement;
}

export function SettlementCard({ settlement }: SettlementCardProps) {
  const isOwed = settlement.userBalance > 0;
  const isOwing = settlement.userBalance < 0;
  const hasBalance = settlement.userBalance !== 0;

  return (
    <Card className="relative shadow-card hover:shadow-card-hover transition-all duration-300 border-0 group">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-lg text-card-foreground group-hover:text-primary transition-colors">
            <Link
              to={`/settlements/${settlement.id}`}
              className="after:absolute after:inset-0 after:rounded-lg focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-primary"
            >
              {settlement.name}
            </Link>
          </h3>
          <ArrowRight className="w-5 h-5 text-muted-foreground group-hover:text-primary group-hover:translate-x-1 transition-all duration-300" />
        </div>
        
        <div className="flex items-center gap-4 text-sm text-muted-foreground">
          <div className="flex items-center gap-1">
            <Users className="w-4 h-4" />
            <span>{settlement.participantCount} {pluralize(settlement.participantCount, 'person', 'people')}</span>
          </div>
          <div className="flex items-center gap-1">
            <Calendar className="w-4 h-4" />
            <span>{settlement.lastActivity}</span>
          </div>
        </div>
      </CardHeader>
      
      <CardContent className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <DollarSign className="w-4 h-4 text-muted-foreground" />
            <span className="text-sm text-muted-foreground">Total expenses</span>
          </div>
          <span className="font-medium">{formatCurrency(settlement.totalExpenses)}</span>
        </div>
        
        {hasBalance && (
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">Your balance</span>
            <Badge 
              variant={isOwed ? "default" : "destructive"}
              className={`
                font-medium rounded-full px-3 py-1
                ${isOwed ? 'bg-green-100 text-green-700 hover:bg-green-200' : ''}
                ${isOwing ? 'bg-red-100 text-red-700 hover:bg-red-200' : ''}
              `}
            >
              {formatCurrency(settlement.userBalance, { signed: true })}
            </Badge>
          </div>
        )}
      </CardContent>
    </Card>
  );
} 