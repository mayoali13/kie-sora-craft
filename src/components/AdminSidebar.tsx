import { LayoutDashboard, DollarSign, LogOut, Users, CreditCard, Receipt, Settings, ChevronDown, Key, Wallet } from 'lucide-react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarFooter,
} from '@/components/ui/sidebar';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';

const mainMenuItems = [
  { title: 'Dashboard', url: '/admin', icon: LayoutDashboard },
  { title: 'Plans', url: '/admin/plans', icon: DollarSign },
  { title: 'Users', url: '/admin/users', icon: Users },
  { title: 'API Settings', url: '/admin/api-settings', icon: Key },
];

const paymentMenuItems = [
  { title: 'Settings', url: '/admin/payments', icon: Settings },
  { title: 'All Transactions', url: '/admin/transactions', icon: Receipt },
  { title: 'Pending Payments', url: '/admin/payments/pending', icon: CreditCard },
  { title: 'Withdrawals', url: '/admin/withdrawals', icon: Wallet },
];

export function AdminSidebar() {
  const { signOut } = useAuth();
  const location = useLocation();
  const isPaymentRoute = location.pathname.includes('/admin/payments') || 
                         location.pathname.includes('/admin/transactions');

  return (
    <Sidebar className="border-r" collapsible="none">
      <SidebarContent className="py-6">
        <SidebarGroup>
          <SidebarGroupLabel className="text-xl font-bold px-4 mb-6">
            🎬 MayoGen Admin
          </SidebarGroupLabel>
          <SidebarGroupContent className="mt-2">
            <SidebarMenu className="space-y-1">
               {mainMenuItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild className="h-11 text-sidebar-foreground">
                    <NavLink
                      to={item.url}
                      end
                      className={({ isActive }) =>
                        isActive
                          ? 'bg-primary text-primary-foreground font-semibold shadow-sm'
                          : 'text-sidebar-foreground hover:bg-muted transition-colors'
                      }
                    >
                      <item.icon className="mr-3 h-5 w-5" />
                      <span className="text-base">{item.title}</span>
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
              
              <Collapsible defaultOpen={isPaymentRoute} className="mt-1">
                <SidebarMenuItem>
                  <CollapsibleTrigger asChild>
                    <SidebarMenuButton className="w-full h-11 text-sidebar-foreground hover:bg-muted">
                      <CreditCard className="mr-3 h-5 w-5" />
                      <span className="text-base">Payments</span>
                      <ChevronDown className="ml-auto h-4 w-4 transition-transform group-data-[state=open]:rotate-180" />
                    </SidebarMenuButton>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <SidebarMenuSub className="ml-4 mt-1 space-y-1">
                      {paymentMenuItems.map((item) => (
                        <SidebarMenuSubItem key={item.title}>
                          <SidebarMenuSubButton asChild className="h-10 text-sidebar-foreground">
                            <NavLink
                              to={item.url}
                              className={({ isActive }) =>
                                isActive
                                  ? 'bg-primary text-primary-foreground font-semibold shadow-sm'
                                  : 'text-sidebar-foreground hover:bg-muted transition-colors'
                              }
                            >
                              <item.icon className="mr-3 h-4 w-4" />
                              <span className="text-sm">{item.title}</span>
                            </NavLink>
                          </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                      ))}
                    </SidebarMenuSub>
                  </CollapsibleContent>
                </SidebarMenuItem>
              </Collapsible>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="p-4 border-t">
        <Button
          onClick={signOut}
          variant="outline"
          size="lg"
          className="w-full h-11 shadow-sm"
        >
          <LogOut className="mr-2 h-5 w-5" />
          <span className="text-base">Sign Out</span>
        </Button>
      </SidebarFooter>
    </Sidebar>
  );
}
