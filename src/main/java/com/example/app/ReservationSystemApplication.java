package com.example.app;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@EnableScheduling
@SpringBootApplication
public class ReservationSystemApplication {
	public static void main(String[] args) {
		SpringApplication.run(ReservationSystemApplication.class, args);
	}
}
